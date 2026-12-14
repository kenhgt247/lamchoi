// Game ôn bài cho thầy cô.
// - /on-bai            : thầy cô dán câu hỏi, chọn kiểu game, nhận mã lớp (cần đăng nhập để lưu, chơi thử thì không)
// - /lop               : học sinh gõ mã lớp
// - /lop/<MÃ>          : chơi game (toàn màn hình), xong thì gửi kết quả cho thầy cô
// - /lop/<MÃ>/ket-qua  : thầy cô xem kết quả cả lớp
// - /lop/thu           : chơi thử bản nháp (đọc từ trình duyệt, không lưu gì)
// Tất cả miễn phí: chỉ dùng D1, không gọi AI.
import { json, now } from './lib/util.js';
import { esc } from './views/util.js';

// Đổi số này mỗi khi sửa file trong public/on-bai/
export const ONBAI_V = 1;
const STYLES = ['quiz', 'race', 'cards'];
const STYLE_EMOJI = { quiz: '🧠', race: '🏎️', cards: '🃏' };
const CODE_ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // bỏ O/0, I/1, L cho khỏi nhầm
const DAILY_LIMIT = 30;
const MAX_RESULTS = 5000;
const fail = (error, status = 400) => json({ ok: false, error }, status);

/* ---------- Bảng dữ liệu (tự tạo nếu chưa chạy migration 0014) ---------- */
let ready = false;
async function ensure(env) {
  if (ready) return;
  await env.DB.batch([
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS quiz_sets (code TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL, style TEXT NOT NULL DEFAULT 'quiz', items TEXT NOT NULL, src TEXT DEFAULT '', n INTEGER NOT NULL DEFAULT 0, plays INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_quiz_sets_user ON quiz_sets(user_id, created_at)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS quiz_results (id INTEGER PRIMARY KEY AUTOINCREMENT, code TEXT NOT NULL, name TEXT NOT NULL DEFAULT '', style TEXT NOT NULL DEFAULT 'quiz', correct INTEGER NOT NULL, total INTEGER NOT NULL, secs INTEGER NOT NULL, wrong TEXT NOT NULL DEFAULT '', created_at INTEGER NOT NULL)`),
    env.DB.prepare('CREATE INDEX IF NOT EXISTS idx_quiz_results_code ON quiz_results(code, created_at)'),
  ]);
  ready = true;
}

function newCode(len = 5) {
  const b = crypto.getRandomValues(new Uint8Array(len));
  return [...b].map((x) => CODE_ABC[x % CODE_ABC.length]).join('');
}

const str = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/** Kiểm tra danh sách câu hỏi trình duyệt gửi lên (đã được parse.js đọc sẵn) */
function cleanItems(raw) {
  if (!Array.isArray(raw)) return null;
  const out = [];
  for (const r of raw.slice(0, 100)) {
    const q = str(r?.q, 300), a = str(r?.a, 150);
    if (!q || !a) continue;
    const w = (Array.isArray(r.w) ? r.w : []).map((x) => str(x, 150)).filter((x) => x && x.toLowerCase() !== a.toLowerCase()).slice(0, 5);
    const g = str(r.g, 300);
    out.push(g ? { q, a, w, g } : { q, a, w });
  }
  return out;
}

async function getSet(env, code) {
  await ensure(env);
  const row = await env.DB.prepare(
    'SELECT s.*, u.name AS author_name, u.handle AS author_handle FROM quiz_sets s LEFT JOIN users u ON u.id = s.user_id WHERE s.code = ?'
  ).bind(String(code).toUpperCase()).first();
  if (!row) return null;
  let items = [];
  try { items = JSON.parse(row.items); } catch {}
  return { ...row, items };
}

/* ---------- API ---------- */
export async function handleOnBaiApi(request, env, user, pathname) {
  if (request.method !== 'POST') return fail('method', 405);
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin) return fail('forbidden', 403);
  let body;
  try { body = await request.json(); } catch { return fail('bad_json'); }
  await ensure(env);

  if (pathname === '/api/on-bai/save') {
    if (!user) return fail('login', 401);
    const title = str(body.title, 80) || 'Ôn bài';
    const style = STYLES.includes(body.style) ? body.style : 'quiz';
    const items = cleanItems(body.items);
    if (!items || items.length < 2) return fail('few');
    const src = String(body.src || '').slice(0, 40000);
    const t = now();
    if (body.code) {
      const old = await env.DB.prepare('SELECT user_id FROM quiz_sets WHERE code = ?').bind(String(body.code).toUpperCase()).first();
      if (!old) return fail('not_found', 404);
      if (old.user_id !== user.id && !user.isMod) return fail('forbidden', 403);
      await env.DB.prepare('UPDATE quiz_sets SET title = ?, style = ?, items = ?, src = ?, n = ?, updated_at = ? WHERE code = ?')
        .bind(title, style, JSON.stringify(items), src, items.length, t, String(body.code).toUpperCase()).run();
      return json({ ok: true, code: String(body.code).toUpperCase() });
    }
    const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM quiz_sets WHERE user_id = ? AND created_at > ?').bind(user.id, t - 864e5).first();
    if (!user.isAdmin && (n?.n || 0) >= DAILY_LIMIT) return fail('daily_limit', 429);
    for (let i = 0; i < 6; i++) {
      const code = newCode(i < 4 ? 5 : 6);
      const r = await env.DB.prepare('INSERT OR IGNORE INTO quiz_sets (code, user_id, title, style, items, src, n, plays, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)')
        .bind(code, user.id, title, style, JSON.stringify(items), src, items.length, t, t).run();
      if (r.meta?.changes) return json({ ok: true, code });
    }
    return fail('busy', 503);
  }

  if (pathname === '/api/on-bai/delete') {
    if (!user) return fail('login', 401);
    const code = String(body.code || '').toUpperCase();
    const row = await env.DB.prepare('SELECT user_id FROM quiz_sets WHERE code = ?').bind(code).first();
    if (!row) return fail('not_found', 404);
    if (row.user_id !== user.id && !user.isMod) return fail('forbidden', 403);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM quiz_results WHERE code = ?').bind(code),
      env.DB.prepare('DELETE FROM quiz_sets WHERE code = ?').bind(code),
    ]);
    return json({ ok: true });
  }

  if (pathname === '/api/on-bai/result') {
    const code = String(body.code || '').toUpperCase();
    if (!/^[A-Z0-9]{4,8}$/.test(code)) return fail('code');
    const total = Math.floor(+body.total);
    const correct = Math.floor(+body.correct);
    const secs = Math.floor(+body.secs);
    if (!(total >= 1 && total <= 100 && correct >= 0 && correct <= total && secs >= 0 && secs <= 36000)) return fail('bad');
    const style = STYLES.includes(body.style) ? body.style : 'quiz';
    const wrong = (Array.isArray(body.wrong) ? body.wrong : []).map((x) => Math.floor(+x)).filter((x) => x >= 0 && x < 100).slice(0, 100);
    // Đếm lượt chơi và giới hạn tối đa kết quả lưu cho mỗi mã
    const up = await env.DB.prepare('UPDATE quiz_sets SET plays = plays + 1 WHERE code = ? AND plays < ?').bind(code, MAX_RESULTS).run();
    if (!up.meta?.changes) return fail('full_or_missing', 404);
    await env.DB.prepare('INSERT INTO quiz_results (code, name, style, correct, total, secs, wrong, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(code, str(body.name, 40), style, correct, total, secs, [...new Set(wrong)].join(','), now()).run();
    return json({ ok: true });
  }
  return fail('not_found', 404);
}

/* ---------- Trang ---------- */
/** Trả về Response nếu đường dẫn thuộc phần ôn bài, ngược lại trả null */
export async function handleOnBaiPage({ env, url, user, path, lang, t, L, ctx, render, html, loginHref }) {
  if (path !== '/on-bai' && path !== '/lop' && !path.startsWith('/lop/')) return null;
  const T = (k, v) => t('onbai.' + k, v);
  const css = `<link rel="stylesheet" href="/on-bai/on-bai.css?v=${ONBAI_V}">`;

  if (path === '/lop') {
    const ma = str(url.searchParams.get('ma'), 12).replace(/\s/g, '').toUpperCase();
    if (ma) return Response.redirect(url.origin + L('/lop/' + ma), 302);
    return render({ title: T('join.title'), description: T('join.lead'), active: 'onbai', body: css + joinPage(ctx, T, L) });
  }

  if (path === '/lop/thu') {
    return html(playPage({ lang, T, L, preview: true, data: null }));
  }

  let m = path.match(/^\/lop\/([A-Za-z0-9]{4,8})\/ket-qua$/);
  if (m) {
    if (!user) return Response.redirect(url.origin + loginHref, 302);
    const set = await getSet(env, m[1]);
    if (!set || (set.user_id !== user.id && !user.isMod)) return null;
    const rows = (await env.DB.prepare('SELECT name, style, correct, total, secs, wrong, created_at FROM quiz_results WHERE code = ? ORDER BY created_at DESC LIMIT 500').bind(set.code).all()).results;
    return render({ title: T('results.title') + ' · ' + set.title, active: 'onbai', body: css + resultsPage(ctx, T, L, set, rows, url.origin) });
  }

  m = path.match(/^\/lop\/([A-Za-z0-9]{4,8})$/);
  if (m) {
    const code = m[1].toUpperCase();
    if (m[1] !== code) return Response.redirect(url.origin + L('/lop/' + code), 301);
    const set = await getSet(env, code);
    if (!set) return render({ title: T('join.title'), active: 'onbai', body: css + joinPage(ctx, T, L, code) }, 404);
    return html(playPage({ lang, T, L, preview: false, data: set }));
  }

  if (path === '/on-bai') {
    let edit = null, mine = [];
    if (user) {
      await ensure(env);
      mine = (await env.DB.prepare('SELECT code, title, style, n, plays, created_at FROM quiz_sets WHERE user_id = ? ORDER BY created_at DESC LIMIT 100').bind(user.id).all()).results;
      const sua = url.searchParams.get('sua');
      if (sua) {
        const s = await getSet(env, sua);
        if (s && (s.user_id === user.id || user.isMod)) edit = { code: s.code, title: s.title, style: s.style, src: s.src || '', items: s.items };
      }
    }
    return render({ title: T('maker.title'), description: T('maker.lead'), active: 'onbai', body: css + makerPage(ctx, T, L, { user, edit, mine, loginHref: `/auth/google?next=${encodeURIComponent(L('/on-bai'))}`, origin: url.origin }) });
  }
  return null;
}

/* ---------- Giao diện ---------- */
const safeJson = (o) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

function playPage({ lang, T, L, preview, data }) {
  const s = T('play');
  const ob = data
    ? { code: data.code, title: data.title, by: data.author_name || '', style: data.style, items: data.items, api: '/api/on-bai/result', home: L('/on-bai') }
    : null;
  const title = data ? `${data.title} · ${T('play.tag')}` : T('play.preview');
  return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#4c1d95">
<meta name="robots" content="noindex">
<title>${esc(title)} · Làm Chơi</title>
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(T('play.ogDesc'))}">
<meta property="og:image" content="https://lamchoi.com/og-default.png">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/on-bai/play.css?v=${ONBAI_V}">
</head><body>
<script>${preview
    ? `(function(){var d=null;try{d=JSON.parse(localStorage.getItem('lc-ob-preview')||'null')}catch(e){}d=d||{};window.OB={code:'',title:d.title||'',by:'',style:d.style||'quiz',items:d.items||[],preview:true,s:${safeJson(s)}};})();`
    : `window.OB=${safeJson({ ...ob, s })};`}</script>
<script src="/on-bai/play.js?v=${ONBAI_V}"></script>
</body></html>`;
}

function joinPage(ctx, T, L, missing = '') {
  return `
<section class="wrap narrow ob-join">
  <div class="ob-join-card glass">
    <div class="ob-join-emoji">🎒</div>
    <h1>${T('join.title')}</h1>
    <p class="muted">${T('join.lead')}</p>
    ${missing ? `<p class="ob-warn">${T('join.missing', { code: esc(missing) })}</p>` : ''}
    <form action="${L('/lop')}" method="get" class="ob-join-form">
      <input name="ma" class="ob-code-input" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="${esc(T('join.placeholder'))}" aria-label="${esc(T('join.placeholder'))}" required autofocus>
      <button class="btn btn-primary btn-lg">${T('join.go')}</button>
    </form>
  </div>
  <p class="center muted small ob-join-teacher">${T('join.teacher', { href: L('/on-bai') })}</p>
</section>`;
}

/** Mục giới thiệu ngắn trên trang chủ */
export function onbaiHomeSection(ctx) {
  const { t } = ctx;
  const L = (p) => (ctx.lang === 'vi' ? p : `/${ctx.lang}${p === '/' ? '' : p}`);
  return `<link rel="stylesheet" href="/on-bai/on-bai.css?v=${ONBAI_V}">
<section class="wrap section-tight ob-promo glass">
  <div class="ob-promo-emoji" aria-hidden="true">🍎</div>
  <div class="ob-promo-text"><b>${t('onbai.promo.title')}</b><span class="muted">${t('onbai.promo.text')}</span></div>
  <div class="ob-promo-actions"><a class="btn btn-primary btn-sm" href="${L('/on-bai')}">${t('onbai.promo.make')}</a><a class="btn btn-ghost btn-sm" href="${L('/lop')}">${t('onbai.promo.join')}</a></div>
</section>`;
}

function makerPage(ctx, T, L, { user, edit, mine, loginHref, origin }) {
  const styleCard = (k) => `<label class="ob-style"><input type="radio" name="style" value="${k}"${(edit?.style || 'quiz') === k ? ' checked' : ''}>
      <span class="ob-style-emoji">${STYLE_EMOJI[k]}</span><b>${T('play.style_' + k)}</b><small>${T('maker.styleHint_' + k)}</small></label>`;
  const host = origin.replace(/^https?:\/\//, '');
  return `
<section class="wrap page-head narrow ob-head">
  <span class="ob-kicker">🍎 ${T('maker.kicker')}</span>
  <h1>${edit ? T('maker.editTitle') : T('maker.title')}</h1>
  <p class="lead">${T('maker.lead')}</p>
  <ol class="ob-steps"><li><b>1</b>${T('maker.step1')}</li><li><b>2</b>${T('maker.step2')}</li><li><b>3</b>${T('maker.step3')}</li></ol>
</section>
<section class="wrap narrow">
  <form class="ob-form glass" id="ob-form" novalidate>
    <div class="field">
      <label for="ob-title">${T('maker.titleLabel')}</label>
      <input id="ob-title" maxlength="80" placeholder="${esc(T('maker.titlePh'))}" value="${esc(edit?.title || '')}">
    </div>
    <div class="field">
      <label for="ob-src">${T('maker.srcLabel')}</label>
      <div class="ob-tools">
        <button type="button" class="btn btn-ghost btn-sm" id="ob-paste">📋 ${T('maker.paste')}</button>
        <button type="button" class="btn btn-ghost btn-sm" id="ob-example">✨ ${T('maker.example')}</button>
        <button type="button" class="link-btn" id="ob-clear">${T('maker.clear')}</button>
      </div>
      <textarea id="ob-src" rows="12" spellcheck="false" placeholder="${esc(T('maker.srcPh'))}">${esc(edit?.src || '')}</textarea>
      <div class="ob-status" id="ob-status" role="status"></div>
      <ul class="ob-errors" id="ob-errors" hidden></ul>
      <details class="ob-list" id="ob-list-wrap" hidden><summary id="ob-list-sum"></summary><ol id="ob-list"></ol></details>
      <details class="ob-help">
        <summary>${T('maker.helpTitle')}</summary>
        <p>${T('maker.help1')}</p>
        <pre>${esc(T('maker.help1Ex'))}</pre>
        <p>${T('maker.help2')}</p>
        <pre>${esc(T('maker.help2Ex'))}</pre>
        <p class="muted small">${T('maker.helpNote')}</p>
      </details>
    </div>
    <div class="field">
      <label>${T('maker.styleLabel')}</label>
      <div class="ob-styles">${STYLES.map(styleCard).join('')}</div>
      <p class="hint">${T('maker.styleNote')}</p>
    </div>
    <div class="ob-actions">
      <button type="button" class="btn btn-ghost btn-lg" id="ob-try">▶ ${T('maker.try')}</button>
      <button type="submit" class="btn btn-primary btn-lg" id="ob-save">${edit ? T('maker.saveEdit') : T('maker.save')}</button>
    </div>
    ${user ? '' : `<p class="hint center">${T('maker.loginNote')}</p>`}
  </form>

  <div class="ob-done glass" id="ob-done" hidden>
    <div class="ob-done-emoji">🎉</div>
    <h2>${T('maker.doneTitle')}</h2>
    <p class="muted">${T('maker.doneText', { host: esc(host) })}</p>
    <div class="ob-code" id="ob-code"></div>
    <div class="ob-link mono" id="ob-link"></div>
    <div class="ob-done-actions">
      <button type="button" class="btn btn-primary" id="ob-copy">🔗 ${T('maker.copy')}</button>
      <button type="button" class="btn btn-ghost" id="ob-share">📤 ${T('maker.share')}</button>
      <a class="btn btn-ghost" id="ob-open" target="_blank" rel="noopener">▶ ${T('maker.open')}</a>
      <a class="btn btn-ghost" id="ob-results">📊 ${T('maker.results')}</a>
    </div>
    <button type="button" class="link-btn" id="ob-again">${T('maker.another')}</button>
  </div>

  ${user ? minePage(T, L, mine) : ''}
</section>
<dialog class="ob-modal" id="ob-modal">
  <div class="ob-modal-bar"><b>👀 ${T('maker.previewTitle')}</b><button type="button" class="btn btn-ghost btn-sm" id="ob-modal-close">✕ ${T('maker.close')}</button></div>
  <iframe id="ob-frame" title="${esc(T('maker.previewTitle'))}"></iframe>
</dialog>
<script>window.OBM=${safeJson({
    lang: ctx.lang,
    loggedIn: !!user,
    login: loginHref,
    edit: edit ? { code: edit.code } : null,
    hasEditSrc: !!edit?.src,
    editItems: edit && !edit.src ? edit.items : null,
    playUrl: L('/lop/'),
    previewUrl: L('/lop/thu'),
    resultsUrl: L('/lop/'),
    joinUrl: origin + L('/lop'),
    host,
    s: T('maker.js'),
  })};</script>
<script src="/on-bai/parse.js?v=${ONBAI_V}" defer></script>
<script src="/on-bai/maker.js?v=${ONBAI_V}" defer></script>`;
}

function minePage(T, L, mine) {
  if (!mine.length) return '';
  return `
  <div class="ob-mine" id="ob-mine">
    <h2>${T('mine.title')}</h2>
    <ul class="ob-mine-list">${mine.map((s) => `
      <li class="glass" data-code="${esc(s.code)}">
        <span class="ob-mine-emoji" aria-hidden="true">${STYLE_EMOJI[s.style] || '🧠'}</span>
        <div class="ob-mine-main"><b>${esc(s.title)}</b><small class="muted">${T('mine.meta', { code: esc(s.code), n: s.n, plays: s.plays })}</small></div>
        <div class="ob-mine-actions">
          <a class="btn btn-ghost btn-sm" href="${L('/lop/' + s.code)}" target="_blank" rel="noopener">▶ ${T('mine.play')}</a>
          <a class="btn btn-ghost btn-sm" href="${L('/lop/' + s.code + '/ket-qua')}">📊 ${T('mine.results')}</a>
          <a class="btn btn-ghost btn-sm" href="${L('/on-bai')}?sua=${esc(s.code)}">✏️ ${T('mine.edit')}</a>
          <button type="button" class="btn btn-ghost btn-sm ob-del" data-del="${esc(s.code)}">🗑️</button>
        </div>
      </li>`).join('')}
    </ul>
  </div>`;
}

function resultsPage(ctx, T, L, set, rows, origin) {
  const quizRows = rows.filter((r) => r.style !== 'cards');
  const names = new Set(rows.map((r) => r.name.toLowerCase()).filter(Boolean));
  const avg = quizRows.length ? Math.round((quizRows.reduce((s, r) => s + r.correct / r.total, 0) / quizRows.length) * 100) : null;
  // Câu hay sai nhất (chỉ tính lượt Đố vui và Đua xe)
  const miss = new Array(set.items.length).fill(0);
  for (const r of quizRows) for (const i of String(r.wrong || '').split(',').filter(Boolean)) if (miss[+i] != null) miss[+i]++;
  const hard = miss.map((c, i) => ({ i, c })).filter((x) => x.c > 0).sort((a, b) => b.c - a.c).slice(0, 5);
  // Giờ Việt Nam, dạng 14/12 08:44
  const when = (ms) => { const d = new Date(ms + 7 * 3600e3), p = (x) => String(x).padStart(2, '0'); return `${p(d.getUTCDate())}/${p(d.getUTCMonth() + 1)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`; };
  const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  const csv = [[T('results.colName'), T('results.colScore'), T('results.colTime'), T('results.colStyle'), T('results.colWhen')]]
    .concat(rows.map((r) => [r.name || T('results.noName'), `${r.correct}/${r.total}`, mmss(r.secs), T('play.style_' + r.style), when(r.created_at)]));
  return `
<section class="wrap page-head narrow ob-head">
  <a href="${L('/on-bai')}" class="muted small">← ${T('results.back')}</a>
  <h1>📊 ${esc(set.title)}</h1>
  <p class="lead">${T('results.lead', { code: esc(set.code), link: esc(origin.replace(/^https?:\/\//, '') + L('/lop/' + set.code)) })}</p>
</section>
<section class="wrap narrow">
  <div class="ob-stats">
    <div class="glass"><b>${rows.length}</b><span>${T('results.plays')}</span></div>
    <div class="glass"><b>${names.size}</b><span>${T('results.students')}</span></div>
    <div class="glass"><b>${avg == null ? '–' : avg + '%'}</b><span>${T('results.avg')}</span></div>
  </div>
  ${hard.length ? `<div class="ob-hard glass"><h2>${T('results.hard')}</h2><ol>${hard.map((h) => `<li><b>${esc(set.items[h.i]?.q || '')}</b><span class="muted small">${T('results.hardMeta', { a: esc(set.items[h.i]?.a || ''), n: h.c, total: quizRows.length })}</span></li>`).join('')}</ol></div>` : ''}
  <div class="ob-table-wrap glass">
    <div class="ob-table-head"><h2>${T('results.list')}</h2><div><a class="btn btn-ghost btn-sm" href="">${T('results.refresh')}</a> ${rows.length ? `<button type="button" class="btn btn-ghost btn-sm" id="ob-csv" data-name="${esc(set.code)}">⬇️ ${T('results.csv')}</button>` : ''}</div></div>
    ${rows.length ? `<table class="ob-table"><thead><tr><th>${T('results.colName')}</th><th>${T('results.colScore')}</th><th>${T('results.colTime')}</th><th>${T('results.colStyle')}</th><th>${T('results.colWhen')}</th></tr></thead><tbody>
    ${rows.map((r) => `<tr><td>${r.name ? esc(r.name) : `<span class="muted">${T('results.noName')}</span>`}</td><td><b>${r.correct}/${r.total}</b></td><td>${mmss(r.secs)}</td><td>${STYLE_EMOJI[r.style] || ''} ${T('play.style_' + r.style)}</td><td class="muted">${when(r.created_at)}</td></tr>`).join('')}
    </tbody></table>` : `<p class="muted center ob-empty">${T('results.empty')}</p>`}
  </div>
  <script>window.OBCSV=${safeJson(csv)};</script>
  <script src="/on-bai/maker.js?v=${ONBAI_V}" defer></script>
</section>`;
}
