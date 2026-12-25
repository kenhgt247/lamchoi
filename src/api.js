// Các API (đăng dự án, thích, góp ý, báo cáo, xoá, quản trị)
import { saveAds } from './lib/ads.js';
import { shortSlug, freeSlug, checkSlug, storeSlug } from './lib/slugs.js';
import { logAction } from './lib/adminlog.js';
import { json, newId, now, slugify, hashHue, glyphFor, isHttpUrl, sameOrigin } from './lib/util.js';
import { prepareFiles, prepareZip, fetchGithubZip, storeFiles, deletePrefix, deleteVersion, nextVersion, readSiteFiles, forgetStatus, UploadError } from './lib/sitefiles.js';
import { findSecrets } from './lib/secrets.js';
import { startBig, bigStep, loadBig, endBig } from './lib/bigupload.js';
import { imageType } from './lib/image.js';
import { newToken } from './lib/util.js';
import { appUrl, recordPlay, vnDay } from './data/repo.js';
import { track, bg, sidOf } from './lib/events.js';
import { RESERVED } from './lib/auth.js';
import { scanFiles, scanText } from './lib/scan.js';
import { submitScore, renameGuest, hideEntry } from './lib/scores.js';
import { TET_GAMES } from './data/seed-tet.js';
import { HOC_GAMES } from './data/seed-hoc.js';
import { VIET_GAMES } from './data/seed-viet.js';
import { THETHAO_GAMES } from './data/seed-thethao.js';
import { seedRefresh } from './lib/seedrefresh.js';
import { CATEGORIES, LICENSES, AI_TOOLS } from './data/sample.js';

const DAILY_LIMIT = 10;
const fail = (error, status = 400) => json({ ok: false, error }, status);
const failUpload = (e) => (e.code === 'secret_found' ? json({ ok: false, error: 'secret_found', secrets: e.secrets }, 400) : fail('upload_' + e.code));
const WAITING_PAGE = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Đang chờ build</title>
<body style="margin:0;height:100vh;display:grid;place-items:center;font-family:system-ui;background:#0b0a14;color:#eee;text-align:center;padding:20px">
<div><div style="font-size:56px">⏳</div><h1 style="margin:.3em 0">Đang chờ GitHub build</h1><p style="opacity:.8">Dự án này cần build (React, Vite, Next…). Bản đầu tiên sẽ hiện ở đây sau khi GitHub Actions chạy xong.<br>This project is waiting for its first GitHub build.</p></div>`;

// Địa chỉ mặc định: ngắn gọn từ tên dự án, tự thêm số nếu trùng
const uniqueSlug = (env, name) => freeSlug(env, shortSlug(name));

async function notify(env, { userId, type, actorId, projectId, data = {} }) {
  if (!userId || userId === actorId) return;
  await env.DB.prepare('INSERT INTO notifications (id, user_id, type, actor_id, project_id, data, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .bind(newId(), userId, type, actorId, projectId, JSON.stringify(data), now())
    .run();
}

/** Thử thách đang mở mà dự án muốn tham gia (hoặc null) */
async function pickChallenge(env, id) {
  if (!id) return null;
  const t = now();
  const c = await env.DB.prepare('SELECT id FROM challenges WHERE id = ? AND starts_at <= ? AND ends_at >= ?').bind(id, t, t).first();
  return c ? c.id : null;
}

async function notifyFollowers(env, ownerId, projectId) {
  await env.DB.prepare(
    `INSERT INTO notifications (id, user_id, type, actor_id, project_id, data, is_read, created_at)
     SELECT lower(hex(randomblob(12))), follower_id, 'new_project', ?, ?, '{}', 0, ? FROM follows WHERE followee_id = ? LIMIT 2000`
  )
    .bind(ownerId, projectId, now(), ownerId)
    .run();
}

async function createProject(request, env, user) {
  // Quản trị viên không bị giới hạn (10 game Tết đăng sẵn cũng tính vào tài khoản quản trị)
  const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM projects WHERE user_id = ? AND created_at > ?').bind(user.id, now() - 864e5).first();
  if (!user.isAdmin && (n?.n || 0) >= DAILY_LIMIT) return fail('daily_limit', 429);

  let form;
  try { form = await request.formData(); } catch { return fail('bad_form'); }
  const get = (k) => String(form.get(k) || '').trim();
  const kind = ['upload', 'github', 'link', 'paste'].includes(get('mode')) ? get('mode') : 'link';
  const mode = kind === 'link' ? 'link' : 'hosted';
  const name = get('name');
  const tagline = get('tagline').slice(0, 120);
  const description = get('description').slice(0, 3000);
  const category = get('category');
  const license = get('license');
  const github = get('github');
  const url = get('url');
  const tools = form.getAll('tools').map(String).filter((x) => AI_TOOLS.includes(x)).slice(0, 8);

  if (name.length < 2 || name.length > 60) return fail('name');
  if (!CATEGORIES.includes(category)) return fail('category');
  if (!LICENSES.includes(license)) return fail('license');
  if (form.get('agree') !== 'on') return fail('agree');
  if (github && !/^https:\/\/github\.com\/[\w.-]+/i.test(github)) return fail('github');
  const repoUrl = get('repo');
  if (mode === 'link' && !isHttpUrl(url)) return fail('url');

  let prepared = null;
  let repo = null;
  let needsBuild = false;
  try {
    // "Dán code": trình duyệt gửi code thành file index.html → đi chung đường kiểm tra, quét, duyệt với tải file
    if (kind === 'upload' && get('big')) {
      // Game lớn của quản trị viên: file đã được gửi từng phần vào R2 từ trước
      if (!user.isAdmin) return fail('forbidden', 403);
      prepared = await loadBig(env, user, get('big'), null);
    } else if (kind === 'upload' || kind === 'paste') prepared = await prepareFiles(form.get('file'));
    if (kind === 'github') {
      const g = await fetchGithubZip(repoUrl);
      repo = g.repo;
      try {
        prepared = await prepareZip(g.buf, { fromRepo: true });
      } catch (e) {
        if (!(e instanceof UploadError) || e.code !== 'needs_build') throw e;
        // Dự án cần build (React, Vite, Next…): tạo trang chờ, GitHub Actions sẽ gửi bản build sang sau
        needsBuild = true;
        prepared = { files: [{ path: 'index.html', data: new TextEncoder().encode(WAITING_PAGE) }], skipped: 0, size: WAITING_PAGE.length };
      }
    }
  } catch (e) {
    if (e instanceof UploadError) return failUpload(e);
    throw e;
  }
  // Lỡ để API key / token trong mã → chặn, chỉ rõ file để người dùng xóa
  const secrets = prepared ? findSecrets(prepared.files) : { block: [], warn: [] };
  if (secrets.block.length) return failUpload(Object.assign(new UploadError('secret_found'), { secrets: secrets.block }));

  const id = newId();
  // Người dùng tự chọn địa chỉ (không bắt buộc); để trống thì tạo địa chỉ ngắn từ tên
  const wanted = get('slug').toLowerCase();
  if (wanted) { const bad = await checkSlug(env, wanted); if (bad) return fail(bad); }
  const slug = wanted || (await uniqueSlug(env, name));

  let coverKey = null;
  const cover = form.get('cover');
  if (cover && typeof cover !== 'string' && cover.size) {
    const buf = cover.size <= 2 * 1024 * 1024 ? await cover.arrayBuffer() : null;
    const type = buf && imageType(buf);
    if (!type) return fail('cover');
    coverKey = `c/${id}`;
    await env.SITES.put(coverKey, buf, { httpMetadata: { contentType: type } });
  }
  const stored = prepared?.stored || null;
  const ver = stored ? stored.ver : prepared ? nextVersion(0) : null;
  if (prepared && !stored) await storeFiles(env.SITES, slug, prepared.files, ver);

  const challengeId = await pickChallenge(env, get('challenge'));
  const t = now();
  // Quét cả file lẫn tên, mô tả, link (dự án dạng link ngoài cũng được kiểm tra)
  const scan = scanFiles(prepared ? prepared.files : [], [name, tagline, description, url].join('\n'));
  const status = scan.suspicious ? 'review' : 'live';
  await env.DB.prepare(
    `INSERT INTO projects (id, slug, user_id, name, tagline, description, category, tools, license, mode, url, github, github_repo, cover_key, hue1, hue2, glyph, file_count, size_bytes, created_at, updated_at, deployed_at, status, flags, challenge_id, files_ver, files_slug)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(id, slug, user.id, name, tagline, description, category, JSON.stringify(tools), license, mode, mode === 'link' ? url : null,
      github || (repo ? `https://github.com/${repo}` : null), repo, coverKey,
      hashHue(slug), hashHue(slug, 7), glyphFor(name), prepared?.count ?? prepared?.files.length ?? 0, prepared?.size || 0, t, t, prepared ? t : null,
      status, scan.reasons.length ? JSON.stringify(scan.reasons) : null, challengeId, ver, stored ? stored.fslug : null)
    .run();
  if (stored) await endBig(env, stored.id);
  if (status === 'live') await notifyFollowers(env, user.id, id);

  return json({ ok: true, slug, mode: kind, skipped: prepared?.skipped || 0, needsBuild, review: status === 'review', warn: secrets.warn });
}

async function sha256(text) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Cập nhật phiên bản mới — an toàn:
 * 1) quét trước, 2) ghi bản mới vào thư mục riêng, 3) chuyển sang bản mới trong D1 (một lệnh),
 * 4) giữ bản đang chạy làm "bản trước" để quay lại, 5) chỉ xóa bản cũ hơn nữa.
 * Lỗi ở bất kỳ bước nào trước bước 3 thì bản đang chạy không bị đụng tới.
 */
async function replaceFiles(env, p, prepared) {
  const secrets = findSecrets(prepared.files);
  if (secrets.block.length) throw Object.assign(new UploadError('secret_found'), { secrets: secrets.block });
  const scan = scanFiles(prepared.files, [p.name, p.tagline, p.description].join('\n'));
  const status = p.status === 'live' && scan.suspicious ? 'review' : p.status;
  const cur = p.mode === 'hosted' ? p.files_ver || 0 : null; // 0 = bản cũ trước khi có phiên bản
  const stored = prepared.stored || null; // game lớn: file đã nằm sẵn ở thư mục phiên bản mới
  if (stored && stored.fslug !== storeSlug(p)) throw new UploadError('big_expired');
  const ver = stored ? stored.ver : nextVersion(p.files_ver);
  if (!stored) {
    try {
      await storeFiles(env.SITES, storeSlug(p), prepared.files, ver);
    } catch (e) {
      await deleteVersion(env.SITES, storeSlug(p), ver).catch(() => {});
      throw e;
    }
  }
  const res = await env.DB.prepare(
    "UPDATE projects SET mode = 'hosted', url = NULL, files_ver = ?, prev_ver = ?, file_count = ?, size_bytes = ?, deployed_at = ?, updated_at = ?, status = ?, flags = ? WHERE id = ? AND files_ver IS ?"
  )
    .bind(ver, cur, prepared.count ?? prepared.files.length, prepared.size, now(), now(), status, scan.reasons.length ? JSON.stringify(scan.reasons) : null, p.id, p.files_ver ?? null)
    .run();
  if (!res.meta?.changes) {
    // Có bản cập nhật khác chen vào cùng lúc → bỏ bản này, giữ bản kia
    await deleteVersion(env.SITES, storeSlug(p), ver).catch(() => {});
    if (stored) await endBig(env, stored.id);
    throw new UploadError('busy');
  }
  if (stored) await endBig(env, stored.id);
  forgetStatus(p.slug);
  // Xóa bản cũ hơn "bản trước" (chỉ giữ 2 bản: đang chạy + bản trước)
  if (p.prev_ver != null && p.prev_ver !== cur && p.prev_ver !== ver) await deleteVersion(env.SITES, storeSlug(p), p.prev_ver).catch(() => {});
  return status;
}

/** Nhận file mới: từ form (file .zip/.html) hoặc kéo lại từ GitHub. `env, user` chỉ có khi chủ dự án tự cập nhật trên web */
async function filesFromRequest(request, p, env = null, user = null) {
  const ct = request.headers.get('content-type') || '';
  if (ct.includes('multipart/form-data')) {
    const form = await request.formData();
    if (form.get('big')) {
      // Game lớn của quản trị viên (file đã gửi từng phần vào R2)
      if (!user?.isAdmin) throw new UploadError('forbidden');
      return { prepared: await loadBig(env, user, String(form.get('big')), p.id) };
    }
    if (form.get('source') === 'github') {
      const g = await fetchGithubZip(form.get('repo') || `https://github.com/${p.github_repo}`);
      return { prepared: await prepareZip(g.buf, { fromRepo: true }), repo: g.repo };
    }
    return { prepared: await prepareFiles(form.get('file')) };
  }
  if (p.github_repo) {
    const g = await fetchGithubZip(`https://github.com/${p.github_repo}`);
    return { prepared: await prepareZip(g.buf, { fromRepo: true }), repo: g.repo };
  }
  throw new UploadError('no_file');
}

/** Khóa người chơi: <IP băm>:<mã phiên>. Không lưu IP thật. */
export async function playerKey(request) {
  const ip = request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || '-';
  const ua = request.headers.get('user-agent') || '';
  const h = (await sha256(ip + '|' + ua.slice(0, 120))).slice(0, 12);
  return `${h}:${sidOf(request) || '-'}`;
}

async function projectRow(env, slug) {
  return env.DB.prepare('SELECT * FROM projects WHERE slug = ?').bind(slug).first();
}

export async function handleApi(request, env, user, path, ctx) {
  // Kiểm tra địa chỉ còn trống (gõ tới đâu báo tới đó)
  if (path === '/api/slug-check') {
    const u = new URL(request.url);
    const s = String(u.searchParams.get('s') || '').toLowerCase();
    const pid = u.searchParams.get('p') ? (await projectRow(env, u.searchParams.get('p')))?.id || null : null;
    const name = u.searchParams.get('name');
    if (name && !s) return json({ ok: true, suggest: await uniqueSlug(env, name) });
    const err = await checkSlug(env, s, pid);
    return json({ ok: !err, error: err || undefined, suggest: err === 'slug_taken' ? await freeSlug(env, s) : undefined });
  }

  if (request.method !== 'POST') return fail('method', 405);
  if (!sameOrigin(request)) return fail('origin', 403);

  if (path === '/api/projects') {
    if (!user) return fail('login', 401);
    const mode = new URL(request.url).searchParams.get('m') || '';
    let res;
    try {
      res = await createProject(request, env, user);
    } catch (e) {
      bg(ctx, track(env, request, 'submit_fail', { user, data: { code: 'server' } }));
      throw e;
    }
    // Đo lường: đăng thành công / thất bại (kèm mã lỗi để biết người dùng kẹt ở đâu)
    const out = await res.clone().json().catch(() => ({}));
    if (out.ok) bg(ctx, track(env, request, 'submit_ok', { user, slug: out.slug, data: { mode: out.mode || mode || null, review: !!out.review } }));
    else bg(ctx, track(env, request, 'submit_fail', { user, data: { code: out.error || String(res.status), mode: mode || null } }));
    return res;
  }

  // Game lớn (chỉ quản trị viên): bắt đầu, rồi gửi từng file / từng phần
  if (path === '/api/big/start' || path.startsWith('/api/big/')) {
    if (!user) return fail('login', 401);
    if (!user.isAdmin) return fail('forbidden', 403);
    try {
      if (path === '/api/big/start') return json({ ok: true, ...(await startBig(env, user, await request.json().catch(() => ({})))) });
      const bm = path.match(/^\/api\/big\/([a-f0-9]+)\/(put|mpu|part|mpu-done|mpu-abort)$/);
      if (!bm) return fail('not_found', 404);
      return json(await bigStep(request, env, user, bm[1], bm[2]));
    } catch (e) {
      if (e instanceof UploadError) return e.code === 'forbidden' ? fail('forbidden', 403) : failUpload(e);
      throw e;
    }
  }

  if (path === '/api/me') {
    if (!user) return fail('login', 401);
    const b = await request.json().catch(() => ({}));
    const name = String(b.name || '').trim();
    const handle = String(b.handle || '').trim().toLowerCase();
    const bio = String(b.bio || '').trim();
    if (name.length < 2 || name.length > 60) return fail('name');
    if (!/^[a-z0-9._]{3,24}$/.test(handle) || /^[._]|[._]$/.test(handle) || RESERVED.has(handle)) return fail('handle');
    if (bio.length > 300) return fail('bio');
    const links = {};
    for (const k of ['facebook', 'youtube', 'tiktok', 'website']) {
      const v = String(b['link_' + k] || '').trim();
      if (!v) continue;
      if (!/^https:\/\//i.test(v) || !isHttpUrl(v)) return fail('link');
      links[k] = v.slice(0, 200);
    }
    if (handle !== user.handle && (await env.DB.prepare('SELECT 1 FROM users WHERE handle = ?').bind(handle).first())) return fail('handle_taken');
    await env.DB.prepare('UPDATE users SET name = ?, handle = ?, bio = ?, links = ?, name_locked = 1 WHERE id = ?')
      .bind(name, handle, bio, JSON.stringify(links), user.id)
      .run();
    return json({ ok: true, handle });
  }

  if (path === '/api/notifications/read') {
    if (!user) return fail('login', 401);
    await env.DB.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').bind(user.id).run();
    return json({ ok: true });
  }

  // Tự động cập nhật từ GitHub Actions: POST /api/deploy/<slug>, header Authorization: Bearer <mã>
  let m = path.match(/^\/api\/deploy\/([a-z0-9-]+)$/);
  if (m) {
    const p = await projectRow(env, m[1]);
    const auth = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim();
    if (!p || !auth || !p.deploy_token_hash || (await sha256(auth)) !== p.deploy_token_hash) return fail('bad_token', 401);
    if (p.status === 'hidden') return fail('forbidden', 403);
    try {
      const { prepared } = await filesFromRequest(request, p);
      const st = await replaceFiles(env, p, prepared);
      return json({ ok: true, url: appUrl(env, p.slug), files: prepared.files.length, skipped: prepared.skipped, review: st === 'review' });
    } catch (e) {
      if (e instanceof UploadError) return failUpload(e);
      throw e;
    }
  }

  // Bảng xếp hạng + thách đấu: khách chưa đăng nhập cũng gửi điểm được
  if (path === '/api/score-name') {
    const r = await renameGuest(env, { body: await request.json().catch(() => ({})) });
    return r.error ? fail(r.error) : json(r);
  }
  m = path.match(/^\/api\/projects\/([a-z0-9-]+)\/(score|score-hide)$/);
  if (m) {
    const p = await projectRow(env, m[1]);
    if (!p || p.status !== 'live') return fail('sample', 404);
    const body = await request.json().catch(() => ({}));
    if (m[2] === 'score-hide') {
      if (!user?.isMod) return fail('forbidden', 403);
      await hideEntry(env, body.id, p.id);
      await logAction(env, user, 'score_hide', p.slug);
      return json({ ok: true });
    }
    const r = await submitScore(env, { user, project: p, body, ipHash: (await playerKey(request)).split(':')[0], notify: (n) => notify(env, n) });
    return r.error ? fail(r.error, r.status || 400) : json(r);
  }

  m = path.match(/^\/api\/projects\/([a-z0-9-]+)\/(like|comments|play|report|delete|update|token|edit|og|remix|rollback|pin|rename)$/);
  if (m) {
    const [, slug, action] = m;
    const p = await projectRow(env, slug);
    if (!p) return action === 'play' ? json({ ok: true }) : fail('sample', 404);

    if (action === 'play') {
      if (p.status === 'live') {
        // Chủ dự án tự chơi không cộng vào bảng xếp hạng
        if (!user || user.id !== p.user_id) await recordPlay(env, p.id, await playerKey(request));
        bg(ctx, track(env, request, 'play', { user, slug: p.slug }));
      }
      return json({ ok: true });
    }
    if (action === 'report') {
      const body = await request.json().catch(() => ({}));
      const reason = ['scam', 'malware', 'adult', 'copyright', 'other'].includes(body.reason) ? body.reason : 'other';
      // Chống spam báo cáo: mỗi người 1 báo cáo / dự án, tối đa 20 báo cáo / ngày (vẫn trả "ok" để kẻ spam không dò được)
      const who = user ? 'u:' + user.id : 'ip:' + (await playerKey(request)).split(':')[0];
      const today = vnDay(now());
      const many = await env.DB.prepare('SELECT COUNT(*) AS n FROM report_seen WHERE who = ? AND day = ?').bind(who, today).first();
      if ((many?.n || 0) >= 20) return json({ ok: true });
      const first = await env.DB.prepare('INSERT OR IGNORE INTO report_seen (project_id, who, day) VALUES (?, ?, ?)').bind(p.id, who, today).run();
      if (!first.meta?.changes) return json({ ok: true });
      await env.DB.prepare('INSERT INTO reports (id, project_id, user_id, reason, note, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(newId(), p.id, user?.id || null, reason, String(body.note || '').slice(0, 500), now())
        .run();
      return json({ ok: true });
    }
    if (!user) return fail('login', 401);

    if (action === 'like') {
      const had = await env.DB.prepare('SELECT 1 FROM likes WHERE user_id = ? AND project_id = ?').bind(user.id, p.id).first();
      if (had) {
        await env.DB.batch([
          env.DB.prepare('DELETE FROM likes WHERE user_id = ? AND project_id = ?').bind(user.id, p.id),
          env.DB.prepare('UPDATE projects SET likes = MAX(likes - 1, 0) WHERE id = ?').bind(p.id),
        ]);
      } else {
        await env.DB.batch([
          env.DB.prepare('INSERT INTO likes (user_id, project_id, created_at) VALUES (?, ?, ?)').bind(user.id, p.id, now()),
          env.DB.prepare('UPDATE projects SET likes = likes + 1 WHERE id = ?').bind(p.id),
        ]);
        await notify(env, { userId: p.user_id, type: 'like', actorId: user.id, projectId: p.id });
      }
      const r = await env.DB.prepare('SELECT likes FROM projects WHERE id = ?').bind(p.id).first();
      return json({ ok: true, liked: !had, likes: r.likes });
    }
    if (action === 'comments') {
      const body = await request.json().catch(() => ({}));
      const text = String(body.text || '').trim().slice(0, 1000);
      if (text.length < 2) return fail('comment');
      const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM comments WHERE user_id = ? AND created_at > ?').bind(user.id, now() - 60000).first();
      if ((recent?.n || 0) >= 5) return fail('slow_down', 429);
      await env.DB.batch([
        env.DB.prepare('INSERT INTO comments (id, project_id, user_id, body, created_at) VALUES (?, ?, ?, ?, ?)').bind(newId(), p.id, user.id, text, now()),
        env.DB.prepare('UPDATE projects SET comments = comments + 1 WHERE id = ?').bind(p.id),
      ]);
      await notify(env, { userId: p.user_id, type: 'comment', actorId: user.id, projectId: p.id, data: { text: text.slice(0, 140) } });
      return json({ ok: true });
    }
    if (action === 'remix') {
      if (p.status !== 'live' || p.mode !== 'hosted' || !['remix', 'commercial'].includes(p.license)) return fail('no_remix', 403);
      const n = await env.DB.prepare('SELECT COUNT(*) AS n FROM projects WHERE user_id = ? AND created_at > ?').bind(user.id, now() - 864e5).first();
      if (!user.isAdmin && (n?.n || 0) >= DAILY_LIMIT) return fail('daily_limit', 429);
      // Game rất lớn (quản trị viên tải lên) không sao chép được trong một lần chạy Worker
      if ((p.size_bytes || 0) > 60 * 1024 * 1024) return fail('upload_too_big');
      const files = await readSiteFiles(env.SITES, storeSlug(p), p.files_ver);
      if (!files.length) return fail('upload_empty');
      const id = newId();
      const name = `${p.name} (làm lại)`.slice(0, 60);
      const slug = await uniqueSlug(env, `${p.slug}-lam-lai`);
      const ver = nextVersion(0);
      await storeFiles(env.SITES, slug, files, ver);
      const t = now();
      const size = files.reduce((s, f) => s + f.data.length, 0);
      await env.DB.prepare(
        `INSERT INTO projects (id, slug, user_id, name, tagline, description, category, tools, license, mode, hue1, hue2, glyph, file_count, size_bytes, created_at, updated_at, deployed_at, status, remix_of, files_ver)
         VALUES (?, ?, ?, ?, ?, '', ?, ?, ?, 'hosted', ?, ?, ?, ?, ?, ?, ?, ?, 'live', ?, ?)`
      )
        .bind(id, slug, user.id, name, p.tagline, p.category, p.tools, p.license, hashHue(slug), hashHue(slug, 7), glyphFor(name), files.length, size, t, t, t, p.id, ver)
        .run();
      await notify(env, { userId: p.user_id, type: 'remix', actorId: user.id, projectId: p.id });
      return json({ ok: true, slug });
    }
    if (action === 'edit') {
      if (p.user_id !== user.id) return fail('forbidden', 403);
      let form;
      try { form = await request.formData(); } catch { return fail('bad_form'); }
      const get = (k) => String(form.get(k) || '').trim();
      const name = get('name');
      const category = get('category');
      const license = get('license');
      const github = get('github');
      if (name.length < 2 || name.length > 60) return fail('name');
      if (!CATEGORIES.includes(category)) return fail('category');
      if (!LICENSES.includes(license)) return fail('license');
      if (github && !/^https:\/\/github\.com\/[\w.-]+/i.test(github)) return fail('github');
      const tools = form.getAll('tools').map(String).filter((t) => AI_TOOLS.includes(t)).slice(0, 8);
      let coverKey = p.cover_key;
      const cover = form.get('cover');
      if (cover && typeof cover !== 'string' && cover.size) {
        const buf = cover.size <= 2 * 1024 * 1024 ? await cover.arrayBuffer() : null;
        const type = buf && imageType(buf);
        if (!type) return fail('cover');
        coverKey = `c/${p.id}`;
        await env.SITES.put(coverKey, buf, { httpMetadata: { contentType: type } });
      } else if (form.get('removeCover') === 'on' && coverKey) {
        await env.SITES.delete(coverKey);
        coverKey = null;
      }
      // Sửa tên / mô tả thành nội dung vi phạm → chuyển về chờ duyệt
      const textScan = scanText([name, get('tagline'), get('description')].join('\n'));
      if (textScan.suspicious && p.status === 'live') {
        await env.DB.prepare("UPDATE projects SET status = 'review', flags = ? WHERE id = ?").bind(JSON.stringify(textScan.reasons), p.id).run();
        forgetStatus(p.slug);
      }
      await env.DB.prepare(
        'UPDATE projects SET name = ?, tagline = ?, description = ?, category = ?, tools = ?, license = ?, github = ?, cover_key = ?, glyph = ?, challenge_id = ?, updated_at = ? WHERE id = ?'
      )
        .bind(name, get('tagline').slice(0, 120), get('description').slice(0, 3000), category, JSON.stringify(tools), license, github || null, coverKey, glyphFor(name),
          form.has('challenge') ? (await pickChallenge(env, get('challenge'))) || (get('challenge') === p.challenge_id ? p.challenge_id : null) : p.challenge_id, now(), p.id)
        .run();
      return json({ ok: true, review: textScan.suspicious && p.status === 'live' });
    }
    if (action === 'og') {
      // Ảnh chia sẻ Facebook/Zalo do trình duyệt của chủ dự án vẽ sẵn (PNG 1200x630)
      if (p.user_id !== user.id) return fail('forbidden', 403);
      const buf = await request.arrayBuffer();
      const head = new Uint8Array(buf.slice(0, 8));
      if (buf.byteLength > 1.5 * 1024 * 1024 || head[0] !== 0x89 || head[1] !== 0x50) return fail('bad_image');
      await env.SITES.put(`og/${p.id}.png`, buf, { httpMetadata: { contentType: 'image/png' } });
      await env.DB.prepare('UPDATE projects SET og_key = ?, og_at = ? WHERE id = ?').bind(`og/${p.id}.png`, now() + 1, p.id).run();
      return json({ ok: true });
    }
    if (action === 'update' || action === 'token') {
      // Quản trị viên cũng cập nhật được file của bất kỳ dự án nào (không tạo mã deploy thay chủ dự án)
      if (p.user_id !== user.id && !(action === 'update' && user.isAdmin)) return fail('forbidden', 403);
      if (action === 'token') {
        const token = 'lc_' + newToken();
        await env.DB.prepare('UPDATE projects SET deploy_token_hash = ? WHERE id = ?').bind(await sha256(token), p.id).run();
        return json({ ok: true, token });
      }
      try {
        const { prepared, repo } = await filesFromRequest(request, p, env, user);
        const st = await replaceFiles(env, p, prepared);
        if (repo) await env.DB.prepare('UPDATE projects SET github_repo = ?, github = COALESCE(github, ?) WHERE id = ?').bind(repo, `https://github.com/${repo}`, p.id).run();
        return json({ ok: true, skipped: prepared.skipped, review: st === 'review' });
      } catch (e) {
        if (e instanceof UploadError) return failUpload(e);
        throw e;
      }
    }
    if (action === 'rename') {
      // Đổi địa chỉ: file giữ nguyên chỗ, địa chỉ cũ tự chuyển hướng sang địa chỉ mới
      if (p.user_id !== user.id && !user.isAdmin) return fail('forbidden', 403);
      const b = await request.json().catch(() => ({}));
      const to = String(b.slug || '').trim().toLowerCase();
      if (to === p.slug) return json({ ok: true, slug: to });
      const bad = await checkSlug(env, to, p.id);
      if (bad) return fail(bad);
      const recent = await env.DB.prepare('SELECT COUNT(*) AS n FROM slug_redirects WHERE project_id = ? AND created_at > ?').bind(p.id, now() - 30 * 864e5).first();
      if (!user.isAdmin && (recent?.n || 0) >= 3) return fail('slug_limit', 429);
      await env.DB.batch([
        env.DB.prepare('INSERT OR REPLACE INTO slug_redirects (old_slug, project_id, created_at) VALUES (?, ?, ?)').bind(p.slug, p.id, now()),
        env.DB.prepare('UPDATE projects SET slug = ?, files_slug = ?, updated_at = ? WHERE id = ?').bind(to, storeSlug(p), now(), p.id),
      ]);
      forgetStatus(p.slug); forgetStatus(to);
      return json({ ok: true, slug: to });
    }
    if (action === 'pin') {
      // Ghim / bỏ ghim dự án của chính mình lên đầu hồ sơ
      if (p.user_id !== user.id) return fail('forbidden', 403);
      if (p.status !== 'live') return fail('forbidden', 403);
      const pinned = user.pinned_project_id !== p.id;
      await env.DB.prepare('UPDATE users SET pinned_project_id = ? WHERE id = ?').bind(pinned ? p.id : null, user.id).run();
      return json({ ok: true, pinned });
    }
    if (action === 'rollback') {
      // Quay lại bản trước: đổi chỗ "bản đang chạy" và "bản trước" (có thể bấm lần nữa để quay về)
      if (p.user_id !== user.id && !user.isAdmin) return fail('forbidden', 403);
      if (p.mode !== 'hosted' || p.prev_ver == null) return fail('no_prev');
      const res = await env.DB.prepare('UPDATE projects SET files_ver = prev_ver, prev_ver = files_ver, deployed_at = ?, updated_at = ? WHERE id = ? AND files_ver IS ? AND prev_ver IS ?')
        .bind(now(), now(), p.id, p.files_ver ?? null, p.prev_ver).run();
      if (!res.meta?.changes) return fail('busy', 409);
      forgetStatus(p.slug);
      return json({ ok: true });
    }
    if (action === 'delete') {
      if (p.user_id !== user.id && !user.isAdmin) return fail('forbidden', 403);
      await deletePrefix(env.SITES, `s/${storeSlug(p)}/`);
      await env.DB.prepare('DELETE FROM slug_redirects WHERE project_id = ?').bind(p.id).run();
      forgetStatus(p.slug);
      if (p.cover_key) await env.SITES.delete(p.cover_key);
      await env.DB.batch([
        env.DB.prepare('DELETE FROM projects WHERE id = ?').bind(p.id),
        env.DB.prepare('DELETE FROM likes WHERE project_id = ?').bind(p.id),
        env.DB.prepare('DELETE FROM comments WHERE project_id = ?').bind(p.id),
        env.DB.prepare('DELETE FROM notifications WHERE project_id = ?').bind(p.id),
        env.DB.prepare('DELETE FROM reports WHERE project_id = ?').bind(p.id),
      ]);
      return json({ ok: true });
    }
  }

  // Theo dõi tác giả
  m = path.match(/^\/api\/users\/([a-z0-9._-]+)\/follow$/i);
  if (m) {
    if (!user) return fail('login', 401);
    const target = await env.DB.prepare('SELECT id FROM users WHERE handle = ? AND banned = 0').bind(m[1]).first();
    if (!target || target.id === user.id) return fail('forbidden', 403);
    const had = await env.DB.prepare('SELECT 1 FROM follows WHERE follower_id = ? AND followee_id = ?').bind(user.id, target.id).first();
    if (had) {
      await env.DB.prepare('DELETE FROM follows WHERE follower_id = ? AND followee_id = ?').bind(user.id, target.id).run();
    } else {
      await env.DB.prepare('INSERT INTO follows (follower_id, followee_id, created_at) VALUES (?, ?, ?)').bind(user.id, target.id, now()).run();
      const recent = await env.DB.prepare("SELECT 1 FROM notifications WHERE user_id = ? AND actor_id = ? AND type = 'follow' AND created_at > ?")
        .bind(target.id, user.id, now() - 864e5)
        .first();
      if (!recent) await notify(env, { userId: target.id, type: 'follow', actorId: user.id, projectId: null });
    }
    const c = await env.DB.prepare('SELECT COUNT(*) AS n FROM follows WHERE followee_id = ?').bind(target.id).first();
    return json({ ok: true, following: !had, followers: c?.n || 0 });
  }

  // Quản trị
  m = path.match(/^\/api\/admin\/projects\/([a-z0-9-]+)\/(hide|show)$/);
  if (m) {
    if (!user?.isMod) return fail('forbidden', 403);
    const p = await projectRow(env, m[1]);
    if (!p) return fail('not_found', 404);
    await env.DB.prepare('UPDATE projects SET status = ? WHERE id = ?').bind(m[2] === 'hide' ? 'hidden' : 'live', p.id).run();
    forgetStatus(p.slug);
    await logAction(env, user, m[2] === 'hide' ? 'project_hide' : p.status === 'review' ? 'project_approve' : 'project_show', p.slug);
    if (m[2] === 'show' && p.status === 'review') {
      // Duyệt xong: báo chủ dự án và người theo dõi
      await env.DB.prepare("INSERT INTO notifications (id, user_id, type, actor_id, project_id, data, created_at) VALUES (?, ?, 'approved', NULL, ?, '{}', ?)")
        .bind(newId(), p.user_id, p.id, now())
        .run();
      await notifyFollowers(env, p.user_id, p.id);
    }
    return json({ ok: true });
  }
  // Đăng các gói game làm sẵn (public/seed/<gói>/<slug>.html + <slug>.webp) dưới tài khoản quản trị viên đang đăng nhập
  const seedPacks = { 'seed-tet': ['tet', TET_GAMES], 'seed-hoc': ['hoc', HOC_GAMES], 'seed-viet': ['viet', VIET_GAMES], 'seed-thethao': ['thethao', THETHAO_GAMES] };
  m = path.match(/^\/api\/admin\/(seed-tet|seed-hoc|seed-viet|seed-thethao)$/);
  if (m) {
    if (!user?.isAdmin) return fail('forbidden', 403);
    const [dir, games] = seedPacks[m[1]];
    let added = 0, covered = 0, skipped = 0;
    // Gói miễn phí của Cloudflare chỉ cho mỗi lần gọi khoảng 50 lượt đọc ghi (D1, R2, file tĩnh).
    // Mỗi game mới tốn khoảng 5 lượt, nên mỗi lần chỉ đăng tối đa 4 game; nút ở /admin tự gọi lại đến khi hết.
    const BUDGET = 4;
    let work = 0;
    // Ảnh chụp thật của game → lưu thành ảnh bìa
    const putCover = async (g, id) => {
      const r = await env.ASSETS.fetch(new Request(new URL(`/seed/${dir}/${g.slug}.webp`, request.url)));
      if (!r.ok) return null;
      const buf = await r.arrayBuffer();
      if (imageType(buf) !== 'image/webp') return null;
      await env.SITES.put(`c/${id}`, buf, { httpMetadata: { contentType: 'image/webp' } });
      return `c/${id}`;
    };
    // Một câu hỏi cho cả gói thay vì một câu cho từng game
    const rows = (await env.DB.prepare(`SELECT id, slug, user_id, cover_key FROM projects WHERE slug IN (${games.map(() => '?').join(',')})`)
      .bind(...games.map((g) => g.slug)).all()).results || [];
    const have = new Map(rows.map((r) => [r.slug, r]));
    let left = 0;
    for (const g of games) {
      const old = have.get(g.slug);
      // Tên này đã thuộc về người khác → bỏ qua, không đụng vào dự án của họ
      if (old && old.user_id !== user.id) { skipped++; continue; }
      // Đã đăng và đã có ảnh → xong
      if (old && old.cover_key) continue;
      // Hết lượt cho lần gọi này → để lần gọi sau làm tiếp
      if (work >= BUDGET) { left++; continue; }
      work++;
      if (old) {
        // Game đã đăng từ trước mà chưa có ảnh → gắn ảnh, đánh dấu để vẽ lại ảnh chia sẻ
        const key = await putCover(g, old.id);
        if (key) { await env.DB.prepare('UPDATE projects SET cover_key = ?, updated_at = ? WHERE id = ?').bind(key, now(), old.id).run(); covered++; }
        continue;
      }
      const res = await env.ASSETS.fetch(new Request(new URL(`/seed/${dir}/${g.slug}.html`, request.url)));
      if (!res.ok) continue;
      const data = new Uint8Array(await res.arrayBuffer());
      const ver = nextVersion(0);
      await storeFiles(env.SITES, g.slug, [{ path: 'index.html', data }], ver);
      // Giữ thứ tự trong gói: game đứng trước có giờ đăng sớm hơn, kể cả khi đăng qua nhiều lần gọi
      const t = now() - (games.length - games.indexOf(g)) * 60000;
      const id = newId();
      const coverKey = await putCover(g, id);
      await env.DB.prepare(
        `INSERT INTO projects (id, slug, user_id, name, tagline, description, category, tools, license, mode, hue1, hue2, glyph, file_count, size_bytes, created_at, updated_at, deployed_at, status, files_ver, cover_key)
         VALUES (?, ?, ?, ?, ?, ?, ?, '["Claude"]', 'remix', 'hosted', ?, ?, ?, 1, ?, ?, ?, ?, 'live', ?, ?)`
      )
        .bind(id, g.slug, user.id, g.name, g.tagline, g.description, g.category || 'game', hashHue(g.slug), hashHue(g.slug, 7), g.emoji || glyphFor(g.name), data.length, t, t, t, ver, coverKey)
        .run();
      added++;
    }
    if (added) await logAction(env, user, 'seed_pack', `${dir}: ${added}`);
    return json({ ok: true, added, covered, skipped, left });
  }

  // Cập nhật bản đang chạy của game làm sẵn (VD: gắn báo điểm cho bảng xếp hạng)
  if (path === '/api/admin/seed-refresh') {
    if (!user?.isAdmin) return fail('forbidden', 403);
    const r = await seedRefresh(env, request, user.id);
    if (r.updated) await logAction(env, user, 'seed_refresh', String(r.updated));
    return json({ ok: true, ...r });
  }

  if (path === '/api/admin/challenges') {
    if (!user?.isAdmin) return fail('forbidden', 403);
    const b = await request.json().catch(() => ({}));
    const titleVi = String(b.title_vi || '').trim().slice(0, 80);
    const starts = Date.parse(b.starts + 'T00:00:00+07:00');
    const ends = Date.parse(b.ends + 'T23:59:59+07:00');
    if (titleVi.length < 3 || !starts || !ends || ends <= starts) return fail('challenge');
    const fields = [String(b.emoji || '🏆').slice(0, 8), titleVi, String(b.title_en || '').trim().slice(0, 80) || titleVi,
      String(b.desc_vi || '').slice(0, 2000), String(b.desc_en || '').slice(0, 2000), starts, ends];
    // Sửa thử thách đã có: giữ nguyên đường link (slug) để link đã chia sẻ không bị hỏng
    if (b.id) {
      const res = await env.DB.prepare('UPDATE challenges SET emoji = ?, title_vi = ?, title_en = ?, desc_vi = ?, desc_en = ?, starts_at = ?, ends_at = ? WHERE id = ?')
        .bind(...fields, String(b.id)).run();
      if (!res.meta?.changes) return fail('not_found', 404);
      await logAction(env, user, 'challenge_edit', titleVi);
      return json({ ok: true });
    }
    let slug = slugify(b.slug || titleVi, 40) || 'thu-thach';
    for (let i = 2; await env.DB.prepare('SELECT 1 FROM challenges WHERE slug = ?').bind(slug).first(); i++) slug = `${slugify(b.slug || titleVi, 36)}-${i}`;
    await env.DB.prepare(
      'INSERT INTO challenges (id, slug, emoji, title_vi, title_en, desc_vi, desc_en, starts_at, ends_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    )
      .bind(newId(), slug, ...fields, now())
      .run();
    await logAction(env, user, 'challenge_create', titleVi);
    return json({ ok: true, slug });
  }
  m = path.match(/^\/api\/admin\/challenges\/([a-f0-9]+)\/delete$/);
  if (m) {
    if (!user?.isAdmin) return fail('forbidden', 403);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM challenges WHERE id = ?').bind(m[1]),
      env.DB.prepare('UPDATE projects SET challenge_id = NULL WHERE challenge_id = ?').bind(m[1]),
    ]);
    await logAction(env, user, 'challenge_delete', m[1]);
    return json({ ok: true });
  }

  // Tuyển chọn: Kiểm duyệt viên / Quản trị viên chọn hoặc bỏ chọn dự án
  m = path.match(/^\/api\/admin\/projects\/([a-z0-9-]+)\/feature$/);
  if (m) {
    if (!user?.isMod) return fail('forbidden', 403);
    const p = await projectRow(env, m[1]);
    if (!p) return fail('not_found', 404);
    if (p.status !== 'live') return fail('feature_live');
    const on = !p.featured_at;
    await env.DB.prepare('UPDATE projects SET featured_at = ? WHERE id = ?').bind(on ? now() : null, p.id).run();
    await logAction(env, user, on ? 'feature_on' : 'feature_off', p.slug);
    if (on && p.user_id !== user.id) {
      // Báo tin vui cho tác giả
      await env.DB.prepare("INSERT INTO notifications (id, user_id, type, actor_id, project_id, data, created_at) VALUES (?, ?, 'featured', NULL, ?, '{}', ?)")
        .bind(newId(), p.user_id, p.id, now()).run();
    }
    return json({ ok: true, featured: on });
  }

  m = path.match(/^\/api\/admin\/reports\/([a-f0-9]+)\/resolve$/);
  if (m) {
    if (!user?.isMod) return fail('forbidden', 403);
    await env.DB.prepare('UPDATE reports SET resolved = 1 WHERE id = ?').bind(m[1]).run();
    await logAction(env, user, 'report_resolve', m[1]);
    return json({ ok: true });
  }

  // Quảng cáo: chỉ Chủ sở hữu được bật/tắt và dán mã (mã quảng cáo là mã chạy trên trang)
  if (path === '/api/admin/ads') {
    if (!user?.isOwner) return fail('forbidden', 403);
    const b = await request.json().catch(() => ({}));
    const saved = await saveAds(env, b);
    await logAction(env, user, saved.enabled ? 'ads_on' : 'ads_off', Object.entries(saved.slots).filter(([, s]) => s.on).map(([k]) => k).join(','));
    return json({ ok: true });
  }

  // Phân quyền: chỉ Chủ sở hữu được cấp / thu quyền
  if (path === '/api/admin/roles') {
    if (!user?.isOwner) return fail('forbidden', 403);
    const b = await request.json().catch(() => ({}));
    const role = ['admin', 'mod', ''].includes(b.role) ? b.role : null;
    const who = String(b.who || '').trim().toLowerCase().replace(/^@/, '');
    if (role === null || !who) return fail('role_bad');
    const target = await env.DB.prepare('SELECT id, email, handle FROM users WHERE lower(email) = ? OR handle = ?').bind(who, who).first();
    if (!target) return fail('role_nouser', 404);
    if (target.id === user.id) return fail('role_self');
    await env.DB.prepare('UPDATE users SET role = ?, is_admin = 0 WHERE id = ?').bind(role || null, target.id).run();
    await logAction(env, user, role ? 'role_' + role : 'role_remove', '@' + target.handle);
    return json({ ok: true });
  }
  return fail('not_found', 404);
}
