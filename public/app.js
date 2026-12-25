// Làm Chơi — tương tác phía trình duyệt (không cần thư viện ngoài)
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const LC = window.LC || {};
  const E = (code) => (LC.errors && LC.errors[code]) || (LC.errors && LC.errors.generic) || 'Error';

  /* Toast */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  async function post(url, body) {
    const opt = { method: 'POST', headers: {} };
    if (body !== undefined) { opt.headers['content-type'] = 'application/json'; opt.body = JSON.stringify(body); }
    const res = await fetch(url, opt);
    let data = {};
    try { data = await res.json(); } catch (e) {}
    if (res.status === 401) { location.href = LC.login; throw new Error('login'); }
    if (!data.ok) { toast(E(data.error)); throw new Error(data.error || 'error'); }
    return data;
  }

  /* Đo lường ẩn danh — lỗi ở đây không bao giờ ảnh hưởng người dùng */
  function track(n, extra) {
    try {
      const body = JSON.stringify(Object.assign({ n, p: location.pathname }, extra || {}));
      if (navigator.sendBeacon) navigator.sendBeacon('/api/e', new Blob([body], { type: 'application/json' }));
      else fetch('/api/e', { method: 'POST', headers: { 'content-type': 'application/json' }, body, keepalive: true }).catch(() => {});
    } catch (e) {}
  }
  try {
    // Mã phiên ngẫu nhiên, không chứa thông tin cá nhân — để đếm "người chơi duy nhất"
    if (!/(?:^|; )lc_sid=/.test(document.cookie)) {
      const sid = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');
      document.cookie = 'lc_sid=' + sid + '; path=/; max-age=' + 180 * 86400 + '; samesite=lax' + (location.protocol === 'https:' ? '; secure' : '');
    }
    // Một lượt "ghé thăm" cho mỗi phiên duyệt web, kèm nguồn truy cập
    if (!sessionStorage.getItem('lc_v')) {
      sessionStorage.setItem('lc_v', '1');
      const q = new URLSearchParams(location.search);
      track('visit', { r: document.referrer || '', utm: q.get('utm_source') || q.get('ref') || '' });
    }
  } catch (e) {}

  /* Hiện lỗi dễ hiểu; nếu là khóa bí mật thì chỉ rõ file nào */
  // Quản trị viên tải game lớn hơn 20 MB: trình duyệt giải nén rồi gửi từng file (xem public/bigupload.js)
  const isBig = (f) => !!(LC.admin && f && f.size > 20 * 1048576);
  async function uploadBig(f, slug, onProgress) {
    const { bigUpload } = await import('/bigupload.js?v=' + (LC.v || 1));
    return bigUpload(f, { slug: slug || '', onProgress });
  }

  function showError(el, r) {
    el.textContent = E(r.error);
    if (r.error === 'secret_found' && r.secrets && r.secrets.length) {
      const files = [...new Set(r.secrets.map((s) => s.file))].slice(0, 5).join(', ');
      el.textContent += ' ' + LC.msg.secretIn + ': ' + files;
    }
  }

  /* ===== App (PWA): cài lên màn hình chính, mở như app thật ===== */
  const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (standalone) document.documentElement.classList.add('is-app');
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }
  try {
    if (standalone && !sessionStorage.getItem('lc_app')) { sessionStorage.setItem('lc_app', '1'); track('app_open'); }
  } catch (e) {}
  (function installUi() {
    if (standalone) return;
    const ua = navigator.userAgent;
    const ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const barEl = $('#install-bar');
    const dlg = $('#ios-install');
    let deferred = null;
    const KEY = 'lc_install_hide';
    const hidden = () => { try { return Date.now() < +(localStorage.getItem(KEY) || 0); } catch (e) { return false; } };
    const showButtons = () => $$('[data-install]').forEach((b) => (b.hidden = false));
    // Thanh mời cài: chỉ trên điện thoại, từ lần ghé thứ 2, ẩn 30 ngày khi bấm ✕
    const offerBar = () => {
      if (!barEl || hidden() || !matchMedia('(max-width: 760px)').matches || $('.paste-field')) return;
      let n = 0;
      try { n = +(localStorage.getItem('lc_visits') || 0); } catch (e) {}
      if (n >= 2) barEl.hidden = false;
    };
    try { if (!sessionStorage.getItem('lc_counted')) { sessionStorage.setItem('lc_counted', '1'); localStorage.setItem('lc_visits', String(+(localStorage.getItem('lc_visits') || 0) + 1)); } } catch (e) {}
    addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; showButtons(); offerBar(); });
    if (ios) { showButtons(); offerBar(); }
    $$('[data-install]').forEach((b) => b.addEventListener('click', async (e) => {
      e.preventDefault();
      if (deferred) {
        deferred.prompt();
        const r = await deferred.userChoice.catch(() => null);
        deferred = null;
        if (r && r.outcome === 'accepted' && barEl) barEl.hidden = true;
      } else if (dlg) dlg.showModal();
    }));
    const x = $('.install-close', barEl || document);
    if (x) x.addEventListener('click', () => { barEl.hidden = true; try { localStorage.setItem(KEY, String(Date.now() + 30 * 864e5)); } catch (e) {} });
    addEventListener('appinstalled', () => { if (barEl) barEl.hidden = true; toast(LC.pwa.installed); track('app_install'); });
  })();

  /* Nhớ ngôn ngữ người dùng chọn */
  $$('.lang-switch a, .footer-lang a').forEach((a) =>
    a.addEventListener('click', () => {
      document.cookie = 'lc_lang=' + a.dataset.lang + ';path=/;max-age=31536000;samesite=lax';
    })
  );

  /* Chuông thông báo */
  const bell = $('#bell');
  const panel = $('#notif-panel');
  if (bell && panel) {
    const close = () => { panel.hidden = true; bell.setAttribute('aria-expanded', 'false'); };
    bell.addEventListener('click', (e) => {
      e.stopPropagation();
      panel.hidden = !panel.hidden;
      bell.setAttribute('aria-expanded', String(!panel.hidden));
    });
    panel.addEventListener('click', (e) => e.stopPropagation());
    document.addEventListener('click', close);
    document.addEventListener('keydown', (e) => e.key === 'Escape' && close());
    const read = $('#notif-read');
    if (read) read.addEventListener('click', async () => {
      await post('/api/notifications/read');
      $$('.notif-list li.unread').forEach((li) => li.classList.remove('unread'));
      const b = $('#bell-badge'); if (b) b.remove();
      read.remove();
    });
  }

  /* Thanh chạy trên đầu ngay khi bấm sang trang khác */
  const bar = document.createElement('div'); bar.className = 'nav-bar'; document.body.appendChild(bar);
  let navTo = '';
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || a.target || a.hasAttribute('download')) return;
    const u = new URL(a.href, location.href);
    if (u.origin !== location.origin || u.pathname.startsWith('/download/') || (u.pathname === location.pathname && u.hash)) return;
    // Bấm lại cùng link khi trang đang tải: bỏ qua (bấm nhiều lần sẽ làm trình duyệt tải lại từ đầu, càng chậm)
    if (navTo === u.href) { e.preventDefault(); return; }
    navTo = u.href;
    document.body.classList.add('nav-loading');
    $$('a.is-going').forEach((x) => x.classList.remove('is-going'));
    a.classList.add('is-going'); // link vừa bấm mờ đi + vòng xoay nhỏ: biết ngay là đã nhận lệnh
  });
  addEventListener('pageshow', () => {
    navTo = '';
    document.body.classList.remove('nav-loading');
    $$('a.is-going').forEach((x) => x.classList.remove('is-going'));
  });

  /* Phản hồi tức thì khi bấm: nút gửi form hiện vòng xoay */
  document.addEventListener('click', (e) => {
    const b = e.target.closest('#publish, #send-reply, [data-admin], [data-remix], #update-github');
    if (b) setTimeout(() => { if (b.disabled || b.classList.contains('busy')) b.classList.add('loading'); }, 0);
  }, true);

  /* Nút chưa làm xong */
  $$('[data-soon]').forEach((b) =>
    b.addEventListener('click', (e) => { e.preventDefault(); toast(LC.soon + ' ✦'); })
  );

  /* Chép link */
  $$('[data-copy]').forEach((b) =>
    b.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(b.dataset.copy); toast(LC.copied); } catch (e) { toast(b.dataset.copy); }
    })
  );

  /* Hero: gõ ý tưởng -> AI viết code -> lên sóng */
  const typed = $('#typed');
  const dataEl = $('#prompts-data');
  if (typed && dataEl) {
    const prompts = JSON.parse(dataEl.textContent);
    const rain = $('#code-rain');
    const statusEl = $('#prompt-status');
    const statusWrap = statusEl.parentElement;
    const live = $('#live-card');
    const liveUrl = $('#live-url');
    const liveGlyph = $('#live-glyph');
    const glyphs = ['Ô', 'Tết', '₫', '9×9'];
    const slugs = ['o-an-quan', 'dem-nguoc-tet', 'chia-tien', 'cuu-chuong'];
    const codeLines = [
      '<span class="k">const</span> game = <span class="k">new</span> Board(<span class="s">"ô ăn quan"</span>);',
      '<span class="c">// AI: thêm âm thanh khi rải sỏi</span>',
      'board.on(<span class="s">"move"</span>, () => sound.play(<span class="s">"soi"</span>));',
      '<span class="k">function</span> chiaTien(nhom) { <span class="k">return</span> nhom.tong / nhom.nguoi; }',
      'canvas.fireworks({ mau: [<span class="s">"đỏ"</span>, <span class="s">"vàng"</span>] });',
      '<span class="k">await</span> deploy(<span class="s">"lamchoi.app"</span>);',
      'stars += dung ? <span class="s">1</span> : <span class="s">0</span>;',
      '<span class="c">// ✓ chạy được trên điện thoại</span>',
    ];
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let i = 0;
    const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

    async function cycle() {
      const text = prompts[i % prompts.length];
      typed.textContent = '';
      rain.innerHTML = '';
      live.classList.remove('show');
      statusWrap.classList.remove('done');
      statusEl.textContent = statusEl.dataset.busy;
      for (const ch of text) {
        typed.textContent += ch;
        await sleep(reduce ? 0 : 28 + Math.random() * 40);
      }
      for (let k = 0; k < 6; k++) {
        const line = document.createElement('div');
        line.innerHTML = codeLines[(i * 3 + k) % codeLines.length];
        rain.appendChild(line);
        await sleep(reduce ? 0 : 260);
      }
      statusWrap.classList.add('done');
      statusEl.textContent = statusEl.dataset.done;
      liveUrl.textContent = slugs[i % slugs.length] + '.lamchoi.app';
      liveGlyph.textContent = glyphs[i % glyphs.length];
      live.classList.add('show');
      await sleep(3200);
      i++;
      cycle();
    }
    cycle();
  }


  /* Khám phá: tìm nhanh trong danh sách đang hiện */
  const grid = $('#grid');
  const q = $('#q');
  if (grid && q) {
    const empty = $('#empty');
    q.addEventListener('input', () => {
      const term = q.value.trim().toLowerCase();
      let shown = 0;
      $$('.card', grid).forEach((c) => {
        const ok = !term || c.dataset.name.includes(term);
        c.hidden = !ok;
        if (ok) shown++;
      });
      empty.hidden = shown > 0;
    });
  }

  /* Trang dự án */
  const proj = $('.project[data-slug]');
  const slug = proj && proj.dataset.slug;
  const isSample = proj && proj.dataset.sample === '1';
  const api = (a) => '/api/projects/' + slug + '/' + a;

  /* Chơi toàn màn hình trên điện thoại cho mọi dự án
     (iPhone không cho trang web dùng chế độ toàn màn hình thật nên dùng lớp phủ kín màn hình) */
  const isPhone = () => matchMedia('(max-width: 760px)').matches;
  const stageEl = $('#stage');
  let fullOpen = false;
  function openFull() {
    if (!stageEl || fullOpen) return;
    fullOpen = true;
    stageEl.classList.add('play-full');
    document.documentElement.classList.add('play-full-on');
    // Lớp cha có hiệu ứng kính mờ / overflow sẽ "nhốt" khung cố định → tạm tắt trên các lớp cha
    for (let el = stageEl.parentElement; el && el !== document.body; el = el.parentElement) el.classList.add('pf-anc');
    if (!$('.play-full-bar', stageEl)) {
      const bar = document.createElement('div');
      bar.className = 'play-full-bar';
      bar.innerHTML = '<span class="play-full-name"></span><button type="button" class="play-full-close" aria-label="' + (LC.lang === 'en' ? 'Close' : 'Đóng') + '">✕</button>';
      $('.play-full-name', bar).textContent = ($('.project-title') || {}).textContent || document.title.split(' · ')[0];
      $('.play-full-close', bar).addEventListener('click', () => (history.state && history.state.lcFull ? history.back() : closeFull()));
      stageEl.prepend(bar);
    }
    // Nút Quay lại của điện thoại sẽ thoát toàn màn hình thay vì rời trang
    try { history.pushState({ lcFull: 1 }, ''); } catch (e) {}
  }
  function closeFull() {
    if (!fullOpen) return;
    fullOpen = false;
    stageEl.classList.remove('play-full');
    document.documentElement.classList.remove('play-full-on');
    $$('.pf-anc').forEach((el) => el.classList.remove('pf-anc'));
  }
  window.addEventListener('popstate', () => { if (fullOpen) closeFull(); });
  // Máy tính: phím Esc thoát lớp phủ toàn màn hình (khi trình duyệt không có toàn màn hình thật)
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && fullOpen) (history.state && history.state.lcFull ? history.back() : closeFull()); });

  const runBtn = $('[data-run]');
  const fsFab = $('.stage-fs');
  let gameFrame = null; // khung đang chạy game (để nhận điểm game gửi lên)
  if (runBtn) {
    runBtn.addEventListener('click', () => {
      if (runBtn.dataset.started) return;
      runBtn.dataset.started = '1';
      const poster = $('#poster');
      const f = document.createElement('iframe');
      f.src = runBtn.dataset.run;
      f.title = document.title;
      f.setAttribute('sandbox', runBtn.dataset.sandbox || 'allow-scripts');
      f.setAttribute('allow', 'fullscreen; autoplay; gamepad; clipboard-write; web-share');
      // Giữ ảnh bìa + "Đang tải…" phủ lên trên cho tới khi dự án tải xong (thay vì màn hình đen / trắng)
      const loading = $('.stage-loading', poster);
      runBtn.hidden = true;
      if (loading) loading.hidden = false;
      poster.classList.add('is-loading');
      let done = false;
      const slowT = setTimeout(() => { const sm = loading && $('small', loading); if (sm && sm.dataset.slow) sm.textContent = sm.dataset.slow; }, 8000);
      const finish = () => {
        if (done) return;
        done = true;
        clearTimeout(slowT);
        poster.classList.add('is-done');
        setTimeout(() => poster.remove(), 250);
      };
      f.addEventListener('load', finish);
      setTimeout(finish, 25000); // phòng khi trình duyệt không báo "tải xong"
      $('#stage').appendChild(f);
      gameFrame = f;
      if (fsFab) fsFab.hidden = false;
      if (!isSample) fetch(api('play'), { method: 'POST' }).catch(() => {});
      if (isPhone()) openFull();
    });
  }
  // Đo lường "Chơi thêm" và lời mời "Bạn cũng muốn làm?"
  $$('[data-next]').forEach((a) => a.addEventListener('click', () => track('next_game', { s: a.dataset.next })));
  const ctaMake = $('[data-cta-make]');
  if (ctaMake) ctaMake.addEventListener('click', () => track('cta_make', { s: ($('.project') || {}).dataset?.slug || '' }));
  // Đến từ "Chơi ngay" → chạy luôn, không phải bấm thêm
  if (runBtn && location.hash === '#play') { history.replaceState(null, '', location.pathname + location.search); runBtn.click(); }
  // Nút toàn màn hình (biểu tượng trên thanh địa chỉ và nút to ở góc khung chơi)
  $$('[data-fullscreen]').forEach((fsBtn) => fsBtn.addEventListener('click', () => {
    const notStarted = runBtn && !runBtn.dataset.started;
    if (isPhone()) { if (notStarted) runBtn.click(); else openFull(); return; }
    if (notStarted) runBtn.click();
    const s = $('.stage-frame');
    const req = s.requestFullscreen || s.webkitRequestFullscreen;
    if (!req) return openFull(); // trình duyệt không có toàn màn hình thật → dùng lớp phủ kín cửa sổ
    try { const r = req.call(s); if (r && r.catch) r.catch(() => openFull()); } catch (e) { openFull(); }
  }));

  /* ===== Bảng xếp hạng + thách đấu bạn bè =====
     Game báo điểm: parent.postMessage({ lamchoi: 'score', score: 123 }, '*')
     → gửi lên máy chủ → hiện thanh kết quả trong khung chơi (cả khi toàn màn hình) */
  const LB = LC.lb || {};
  const fillT = (s, v) => String(s || '').replace(/\{(\w+)\}/g, (_, k) => (v[k] != null ? v[k] : ''));
  const nfmt = (v) => new Intl.NumberFormat(LC.lang === 'en' ? 'en-US' : 'vi-VN', { maximumFractionDigits: 2 }).format(v);
  const scoreTxt = (unit, v) => fillT((LB.units || {})[unit] || (LB.units || {}).points || '{n}', { n: nfmt(v) });
  const escT = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get: (k) => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} },
  };
  // Mã người chơi ngẫu nhiên cho khách (máy chủ chỉ lưu bản băm), để giữ kỷ lục trên đúng máy này
  function playerId() {
    let id = store.get('lc_pid');
    if (!/^[a-z0-9]{16,40}$/.test(id)) {
      id = Array.from(crypto.getRandomValues(new Uint8Array(20)), (b) => (b % 36).toString(36)).join('');
      store.set('lc_pid', id);
    }
    return id;
  }
  const mine = () => store.get('lc_mine').split(',').filter(Boolean);
  const addMine = (id) => { const l = mine().filter((x) => x !== id); l.unshift(id); store.set('lc_mine', l.slice(0, 200).join(',')); };
  function markMine(root) {
    const ids = new Set(mine());
    $$('.lb-list li[data-id]', root).forEach((li) => { if (ids.has(li.dataset.id)) li.classList.add('me'); });
  }
  const vsId = proj && proj.dataset.vs;
  let lastAt = 0, lbBar = null;

  window.addEventListener('message', (e) => {
    if (!gameFrame || isSample || e.source !== gameFrame.contentWindow) return;
    const d = e.data;
    if (!d || typeof d !== 'object' || d.lamchoi !== 'score') return;
    const v = Number(d.score);
    if (!isFinite(v) || Date.now() - lastAt < 1500) return;
    lastAt = Date.now();
    sendScore({ score: v, low: d.low === true, unit: typeof d.unit === 'string' ? d.unit.slice(0, 12) : '' });
  });

  async function sendScore(s) {
    try {
      const res = await fetch(api('score'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(Object.assign(s, { pid: playerId(), name: LC.loggedIn ? '' : store.get('lc_name'), vs: vsId || '' })),
      });
      const r = await res.json().catch(() => ({}));
      if (!r.ok) return;
      addMine(r.id);
      showBar(r);
    } catch (e) {}
  }

  function showBar(r) {
    const stage = $('#stage');
    if (!stage) return;
    if (!lbBar) {
      lbBar = document.createElement('div');
      lbBar.className = 'lb-bar';
      lbBar.setAttribute('role', 'status');
      stage.appendChild(lbBar);
    }
    const bits = [fillT(LB.you, { score: `<b>${escT(scoreTxt(r.unit, r.value))}</b>` })];
    if (r.newBest && r.total > 1) bits.push(`<span class="lb-new">${escT(LB.newBest)}</span>`);
    bits.push(escT(fillT(LB.rank, { rank: nfmt(r.rank), total: nfmt(r.total) })));
    let vs = '';
    if (r.vs) {
      const who = escT(r.vs.name || LB.guest + ' #' + r.vs.tag);
      vs = `<p class="lb-vs ${r.vs.beat ? 'win' : ''}">${fillT(r.vs.beat ? LB.beat : LB.notBeat, { name: `<b>${who}</b>`, score: escT(scoreTxt(r.unit, r.vs.value)) })}</p>`;
    }
    lbBar.innerHTML = `<button type="button" class="lb-x" data-lb-x aria-label="${escT(LB.close)}">✕</button>
      <p class="lb-me">🎯 ${bits.join(' · ')}</p>${vs}
      <div class="lb-acts"><button type="button" class="btn btn-primary btn-sm" data-lb-dare>⚔️ ${escT(LB.challenge)}</button><button type="button" class="btn btn-ghost btn-sm" data-lb-open>🏆 ${escT(LB.board)}</button></div>`;
    lbBar.hidden = false;
    lbBar.classList.remove('pop');
    void lbBar.offsetWidth;
    lbBar.classList.add('pop');
    $('[data-lb-x]', lbBar).onclick = () => { lbBar.hidden = true; };
    $('[data-lb-dare]', lbBar).onclick = () => (LC.loggedIn || r.named || store.get('lc_name') ? shareDare(r) : askName(r));
    $('[data-lb-open]', lbBar).onclick = openBoard;
  }

  // Khách chưa có tên: hỏi tên một lần (hiện trên bảng xếp hạng và trong lời thách)
  function askName(r) {
    const acts = $('.lb-acts', lbBar);
    acts.innerHTML = `<form class="lb-name-form"><label><span>${escT(LB.namePrompt)}</span><input name="n" maxlength="24" required autocomplete="nickname" placeholder="${escT(LB.namePlaceholder)}"></label><button class="btn btn-primary btn-sm">${escT(LB.nameSave)}</button></form>`;
    const form = $('form', acts);
    form.n.focus();
    form.onsubmit = async (e) => {
      e.preventDefault();
      const name = form.n.value.trim();
      const res = await fetch('/api/score-name', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pid: playerId(), name }) });
      const d = await res.json().catch(() => ({}));
      if (!d.ok) return toast(E(d.error));
      store.set('lc_name', d.name);
      r.named = true;
      showBar(r);
      shareDare(r);
    };
  }

  async function shareDare(r) {
    const url = location.origin + (LC.lang === 'en' ? '/en' : '') + '/p/' + slug + '?thach=' + r.id;
    const text = fillT(r.low ? LB.shareTextLow : LB.shareTextHigh, { score: scoreTxt(r.unit, r.best), game: proj.dataset.name || document.title });
    if (navigator.share) {
      try { await navigator.share({ title: document.title, text, url }); track('share', { via: 'native', s: slug }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(text + '\n' + url); toast(LB.copied); } catch (e) { toast(url); }
    track('share', { via: 'copy', s: slug });
  }

  // Mở bảng xếp hạng mới nhất (tải lại riêng phần bảng, thoát toàn màn hình nếu đang chơi)
  async function openBoard() {
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    if (fullOpen) { const back = history.state && history.state.lcFull; closeFull(); if (back) history.back(); }
    try {
      const html = await (await fetch(location.pathname + location.search, { headers: { accept: 'text/html' } })).text();
      const fresh = new DOMParser().parseFromString(html, 'text/html').getElementById('leaderboard');
      const old = $('#leaderboard');
      if (fresh) {
        if (old) old.replaceWith(fresh);
        else { const side = $('.project-side .panel'); if (side) side.after(fresh); }
        wireBoard(fresh);
      }
    } catch (e) {}
    const el = $('#leaderboard');
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
  }

  function wireBoard(root) {
    if (!root) return;
    markMine(root);
    $$('[data-lb-tab]', root).forEach((b) => b.addEventListener('click', () => {
      $$('[data-lb-tab]', root).forEach((x) => x.setAttribute('aria-selected', String(x === b)));
      $$('[data-lb-list]', root).forEach((l) => { l.hidden = l.dataset.lbList !== b.dataset.lbTab; });
    }));
    $$('[data-lb-hide]', root).forEach((b) => b.addEventListener('click', async () => {
      try { await post(api('score-hide'), { id: b.dataset.lbHide }); b.closest('li').remove(); } catch (e) {}
    }));
  }
  wireBoard($('#leaderboard'));

  // Dải thách đấu: bấm "Nhận thách đấu" là chạy game luôn
  const darePlay = $('[data-dare-play]');
  if (darePlay && runBtn) darePlay.addEventListener('click', () => {
    runBtn.click();
    const st = $('.stage');
    if (st && !isPhone()) st.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  const like = $('[data-like]');
  if (like) like.addEventListener('click', async () => {
    if (isSample) return toast(E('sample'));
    if (!LC.loggedIn) { location.href = LC.login; return; }
    // Đổi giao diện ngay, gửi lên máy chủ sau (bấm thấy nhanh)
    const nf = new Intl.NumberFormat(LC.lang === 'en' ? 'en-US' : 'vi-VN');
    const b = like.querySelector('b');
    const was = like.classList.contains('liked');
    const n = parseInt(b.textContent.replace(/\D/g, ''), 10) || 0;
    like.classList.toggle('liked', !was);
    b.textContent = nf.format(n + (was ? -1 : 1));
    try {
      const r = await post(api('like'));
      like.classList.toggle('liked', r.liked);
      b.textContent = nf.format(r.likes);
    } catch (e) { like.classList.toggle('liked', was); b.textContent = nf.format(n); }
  });

  const share = $('[data-share]');
  if (share) share.addEventListener('click', async () => {
    const url = location.href;
    if (navigator.share) {
      try { await navigator.share({ title: document.title, url }); track('share', { via: 'native', s: share.dataset.share || '' }); return; } catch (e) {}
    }
    try { await navigator.clipboard.writeText(url); toast(LC.copied); } catch (e) { toast(url); }
    track('share', { via: 'copy', s: share.dataset.share || '' });
  });

  const cform = $('#comment-form');
  if (cform) cform.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = cform.querySelector('button');
    btn.disabled = true;
    try {
      await post(api('comments'), { text: cform.text.value });
      location.hash = 'comments';
      location.reload();
    } catch (err) { btn.disabled = false; }
  });

  const rdlg = $('#report-dialog');
  const rbtn = $('[data-report]');
  if (rbtn && rdlg) {
    rbtn.addEventListener('click', () => (isSample ? toast(E('sample')) : rdlg.showModal()));
    rdlg.addEventListener('close', async () => {
      if (rdlg.returnValue !== 'send') return;
      const f = $('#report-form');
      await post(api('report'), { reason: f.reason.value, note: f.note.value });
      toast(LC.msg.reportSent);
      f.reset();
    });
    // Từ trang link ngắn bấm "Báo cáo vi phạm" → mở luôn hộp báo cáo
    if (location.hash === '#report') rbtn.click();
  }

  const ddlg = $('#delete-dialog');
  const dbtn = $('[data-delete]');
  if (dbtn && ddlg) {
    dbtn.addEventListener('click', () => ddlg.showModal());
    ddlg.addEventListener('close', async () => {
      if (ddlg.returnValue !== 'delete') return;
      await post(api('delete'));
      toast(LC.msg.deleted);
      setTimeout(() => (location.href = LC.lang === 'en' ? '/en/me' : '/me'), 800);
    });
  }

  /* Chép nội dung một ô (mã, file YAML) */
  $$('[data-copy-from]').forEach((b) =>
    b.addEventListener('click', async () => {
      const txt = document.getElementById(b.dataset.copyFrom).textContent;
      try { await navigator.clipboard.writeText(txt); toast(LC.copied); } catch (e) { toast(txt.slice(0, 60)); }
    })
  );

  /* Quản lý dự án: cập nhật file, lấy lại từ GitHub, tạo mã tự động */
  const updErr = $('#update-error');
  async function sendUpdate(fd, btn) {
    updErr.textContent = '';
    if (btn) btn.classList.add('busy');
    toast(LC.msg.processing);
    try {
      const res = await fetch(api('update'), { method: 'POST', body: fd });
      const r = await res.json().catch(() => ({}));
      if (!r.ok) { showError(updErr, r); return; }
      toast(LC.msg.updated);
      setTimeout(() => location.reload(), 900);
    } finally { if (btn) btn.classList.remove('busy'); }
  }
  const pinBtn = $('#pin-btn');
  if (pinBtn) pinBtn.addEventListener('click', async () => {
    pinBtn.disabled = true;
    try {
      const r = await post(api('pin'));
      pinBtn.dataset.pinned = r.pinned ? 1 : 0;
      $('span', pinBtn).textContent = r.pinned ? LC.pin.unpin : LC.pin.pin;
      toast(r.pinned ? LC.pin.pinned : LC.pin.unpinned);
    } catch (e) {} finally { pinBtn.disabled = false; }
  });
  const rb = $('#rollback');
  if (rb) rb.addEventListener('click', async () => {
    rb.disabled = true;
    try { await post(api('rollback')); toast(LC.msg.rolledBack); setTimeout(() => location.reload(), 900); }
    catch (e) { rb.disabled = false; }
  });
  const updFile = $('#update-file');
  if (updFile) updFile.addEventListener('change', async () => {
    const f = updFile.files[0];
    if (!f) return;
    const fd = new FormData();
    if (isBig(f)) {
      // Quản trị viên, game lớn: gửi từng file trước, rồi mới bấm cập nhật
      const btn = updFile.parentElement;
      updErr.textContent = '';
      btn.classList.add('busy');
      try {
        fd.append('big', await uploadBig(f, slug, (p) => toast(LC.msg.uploading.replace('{p}', p))));
      } catch (err) {
        updErr.textContent = E('upload_' + (err.code || 'big_missing'));
        return;
      } finally { btn.classList.remove('busy'); updFile.value = ''; }
    } else fd.append('file', f);
    sendUpdate(fd, updFile.parentElement);
  });
  const updGh = $('#update-github');
  if (updGh) updGh.addEventListener('click', () => {
    const fd = new FormData();
    fd.append('source', 'github');
    sendUpdate(fd, updGh);
  });
  const mk = $('#make-token');
  if (mk) mk.addEventListener('click', async () => {
    const r = await post(api('token'));
    $('#token-value').textContent = r.token;
    $('#token-box').hidden = false;
  });

  /* Sửa thông tin dự án */
  const editForm = $('#edit-form');
  if (editForm) editForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#publish');
    const errEl = $('#form-error');
    errEl.textContent = '';
    btn.disabled = true;
    const fd = new FormData(editForm);
    if (fd.get('cover') && !fd.get('cover').size) fd.delete('cover');
    const slugE = editForm.dataset.slug;
    try {
      const res = await fetch('/api/projects/' + slugE + '/edit', { method: 'POST', body: fd });
      const r = await res.json().catch(() => ({}));
      if (!r.ok) { errEl.textContent = E(r.error); btn.disabled = false; return; }
      toast(LC.saved);
      location.href = (LC.lang === 'en' ? '/en' : '') + '/p/' + slugE;
    } catch (err) { errEl.textContent = E('generic'); btn.disabled = false; }
  });

  /* Sửa hồ sơ */
  const setForm = $('#settings-form');
  if (setForm) setForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = $('#publish');
    const errEl = $('#form-error');
    errEl.textContent = '';
    btn.disabled = true;
    const body = Object.fromEntries(new FormData(setForm));
    try {
      const res = await fetch('/api/me', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const r = await res.json().catch(() => ({}));
      if (!r.ok) { errEl.textContent = E(r.error); btn.disabled = false; return; }
      toast(LC.saved);
      location.href = (LC.lang === 'en' ? '/en' : '') + '/u/' + r.handle;
    } catch (err) { errEl.textContent = E('generic'); btn.disabled = false; }
  });

  /* Ảnh chia sẻ Facebook/Zalo: trình duyệt của chủ dự án vẽ rồi gửi lên (1200x630) */
  if (proj && proj.dataset.og === '1') makeOg(proj.dataset).catch(() => {});
  async function makeOg(d) {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    const W = 1200, H = 630;
    const cv = document.createElement('canvas');
    cv.width = W; cv.height = H;
    const g = cv.getContext('2d');
    const FONT = '"Be Vietnam Pro", system-ui, sans-serif';
    g.fillStyle = '#0b0a14'; g.fillRect(0, 0, W, H);
    const blob = (x, y, r, c) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
    blob(120, 60, 520, 'rgba(109,40,217,.55)'); blob(1150, 560, 560, 'rgba(190,24,93,.45)'); blob(560, 700, 420, 'rgba(180,83,9,.25)');
    const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

    // Ảnh bìa bên phải
    const cx = 690, cy = 80, cs = 450;
    g.save(); rr(cx, cy, cs, cs + 20, 36); g.clip();
    let drew = false;
    if (d.ogCover) {
      try {
        const im = new Image(); im.src = d.ogCover; await im.decode();
        const s = Math.max(cs / im.width, (cs + 20) / im.height);
        g.drawImage(im, cx + (cs - im.width * s) / 2, cy + (cs + 20 - im.height * s) / 2, im.width * s, im.height * s);
        drew = true;
      } catch (e) {}
    }
    if (!drew) {
      g.fillStyle = `hsl(${d.ogH1} 40% 14%)`; g.fillRect(cx, cy, cs, cs + 20);
      let gr = g.createRadialGradient(cx, cy, 0, cx, cy, cs * 1.1); gr.addColorStop(0, `hsl(${d.ogH1} 85% 60%)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(cx, cy, cs, cs + 20);
      gr = g.createRadialGradient(cx + cs, cy + cs, 0, cx + cs, cy + cs, cs * 1.1); gr.addColorStop(0, `hsl(${d.ogH2} 85% 50%)`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(cx, cy, cs, cs + 20);
      g.strokeStyle = 'rgba(255,255,255,.08)';
      for (let i = 0; i <= cs; i += 30) { g.beginPath(); g.moveTo(cx + i, cy); g.lineTo(cx + i, cy + cs + 20); g.moveTo(cx, cy + i); g.lineTo(cx + cs, cy + i); g.stroke(); }
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
      let fs = 170; g.font = `800 ${fs}px ${FONT}`;
      while (g.measureText(d.ogGlyph).width > cs - 60 && fs > 40) { fs -= 10; g.font = `800 ${fs}px ${FONT}`; }
      g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 30;
      g.fillText(d.ogGlyph, cx + cs / 2, cy + (cs + 20) / 2);
      g.shadowBlur = 0;
    }
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 2; rr(cx, cy, cs, cs + 20, 36); g.stroke();

    // Logo
    g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const lg = g.createLinearGradient(70, 70, 130, 130); lg.addColorStop(0, '#7c3aed'); lg.addColorStop(.55, '#db2777'); lg.addColorStop(1, '#f59e0b');
    g.fillStyle = lg; rr(70, 70, 60, 60, 18); g.fill();
    g.fillStyle = '#fff'; g.beginPath();
    [[100, 80], [104, 96], [120, 100], [104, 104], [100, 120], [96, 104], [80, 100], [96, 96]].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.fill();
    g.font = `800 38px ${FONT}`; g.fillStyle = '#f4f2ff'; g.fillText('Làm', 146, 113);
    g.fillStyle = '#f9a8d4'; g.fillText('Chơi', 146 + g.measureText('Làm').width, 113);

    // Chữ
    const wrap = (text, font, maxW, maxLines) => {
      g.font = font;
      const words = String(text).split(/\s+/); const lines = []; let cur = '';
      for (const w of words) {
        const test = cur ? cur + ' ' + w : w;
        if (g.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
      }
      if (cur) lines.push(cur);
      if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…'; }
      return lines;
    };
    let y = 240;
    let size = 70;
    let lines = wrap(d.ogName, `800 ${size}px ${FONT}`, 560, 2);
    if (lines.length > 1) { size = 60; lines = wrap(d.ogName, `800 ${size}px ${FONT}`, 560, 2); }
    g.fillStyle = '#fff';
    lines.forEach((ln) => { g.font = `800 ${size}px ${FONT}`; g.fillText(ln, 70, y); y += size * 1.15; });
    if (d.ogTagline) {
      y += 10;
      wrap(d.ogTagline, `400 30px ${FONT}`, 560, 2).forEach((ln) => { g.font = `400 30px ${FONT}`; g.fillStyle = '#c8c4e0'; g.fillText(ln, 70, y); y += 42; });
    }
    g.font = `600 28px ${FONT}`; g.fillStyle = '#e9e5ff';
    g.fillText(LC.og.by + ' ' + d.ogAuthor, 70, 500);

    // Nút dưới cùng
    let label = d.ogRuns === '1' ? '▶  ' + LC.og.run + ' · ' + d.ogHost : LC.og.visit + ' →';
    g.font = `700 26px ${FONT}`;
    if (g.measureText(label).width > 540) label = '▶  ' + LC.og.run;
    const bw = Math.min(g.measureText(label).width + 48, 590);
    const bg = g.createLinearGradient(70, 0, 70 + bw, 0); bg.addColorStop(0, '#7c3aed'); bg.addColorStop(.6, '#db2777'); bg.addColorStop(1, '#f59e0b');
    g.fillStyle = bg; rr(70, 530, bw, 56, 28); g.fill();
    g.fillStyle = '#fff'; g.save(); rr(70, 530, bw, 56, 28); g.clip(); g.fillText(label, 94, 567); g.restore();

    const png = await new Promise((r) => cv.toBlob(r, 'image/png'));
    if (!png) return;
    await fetch(api('og'), { method: 'POST', headers: { 'content-type': 'image/png' }, body: png });
  }

  /* Theo dõi tác giả */
  $$('[data-follow]').forEach((b) =>
    b.addEventListener('click', async () => {
      if (!LC.loggedIn) { location.href = LC.login; return; }
      const was = b.dataset.on === '1';
      b.textContent = was ? b.dataset.lFollow : b.dataset.lFollowing;
      b.classList.toggle('btn-primary', was); b.classList.toggle('btn-ghost', !was);
      b.disabled = true;
      try {
        const r = await post('/api/users/' + b.dataset.follow + '/follow');
        b.dataset.on = r.following ? 1 : 0;
        b.textContent = r.following ? b.dataset.lFollowing : b.dataset.lFollow;
        b.classList.toggle('btn-primary', !r.following);
        b.classList.toggle('btn-ghost', r.following);
        const c = $('[data-followers]');
        if (c) c.textContent = new Intl.NumberFormat(LC.lang === 'en' ? 'en-US' : 'vi-VN').format(r.followers);
      } finally { b.disabled = false; }
    })
  );

  /* Mở hộp báo cáo khi đến từ nút ⚑ trên lamchoi.app */
  if (location.hash === '#report' && rdlg) setTimeout(() => (isSample ? null : rdlg.showModal()), 300);
  try { if (sessionStorage.getItem('lc_review')) { sessionStorage.removeItem('lc_review'); toast(LC.msg.review); } } catch (e) {}
  try { if (sessionStorage.getItem('lc_warn')) { sessionStorage.removeItem('lc_warn'); setTimeout(() => toast(LC.msg.secretWarn), 2800); } } catch (e) {}

  /* Đếm ngược thử thách */
  const cds = $$('.countdown[data-ends]');
  if (cds.length) {
    const tick = () => cds.forEach((el) => {
      let s = Math.max(0, Math.floor((+el.dataset.ends - Date.now()) / 1000));
      const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
      el.querySelector('b').textContent = (d ? d + ' ' + LC.cd.d + ' ' : '') + h + ' ' + LC.cd.h + ' ' + m + ' ' + LC.cd.m;
    });
    tick(); setInterval(tick, 30000);
  }

  /* Làm lại (remix) */
  const rx = $('[data-remix]');
  if (rx) rx.addEventListener('click', async () => {
    if (!LC.loggedIn) { location.href = LC.login; return; }
    rx.classList.add('busy');
    try {
      const r = await post(api('remix'));
      try { sessionStorage.setItem('lc_remix', '1'); } catch (e) {}
      location.href = (LC.lang === 'en' ? '/en' : '') + '/p/' + r.slug + '/edit';
    } catch (e) { rx.classList.remove('busy'); }
  });
  try { if (sessionStorage.getItem('lc_remix')) { sessionStorage.removeItem('lc_remix'); toast(LC.remixDone); } } catch (e) {}

  /* Quản trị: tạo thử thách */
  /* Địa chỉ dự án: gợi ý ngắn từ tên, báo còn trống ngay khi gõ, đổi địa chỉ */
  $$('[data-slug-field]').forEach((box) => {
    const input = $('input', box), status = $('.slug-status', box);
    const of = box.dataset.of || '';
    const S = LC.slug || {};
    let touched = !!input.value, timer, seq = 0;
    const clean = (v) => v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9-]+/g, '-').replace(/-{2,}/g, '-').replace(/^-/, '').slice(0, 30);
    const show = (html, cls) => { status.className = 'slug-status ' + (cls || ''); status.innerHTML = html; };
    async function check() {
      const v = input.value.replace(/-+$/, '');
      if (!v) { show(`<span class="muted small">${S.hint}</span>`); return; }
      if (of && v === of) { show(''); return; }
      const my = ++seq;
      show(`<span class="muted small">${S.checking}</span>`);
      try {
        const r = await (await fetch('/api/slug-check?s=' + encodeURIComponent(v) + (of ? '&p=' + encodeURIComponent(of) : ''))).json();
        if (my !== seq) return;
        if (r.ok) show(S.ok, 'ok');
        else show(E(r.error) + (r.suggest ? ` <button type="button" class="link-btn" data-use="${r.suggest}">${S.use}: <b>${r.suggest}</b></button>` : ''), 'bad');
        const u = $('[data-use]', status);
        if (u) u.addEventListener('click', () => { input.value = u.dataset.use; touched = true; check(); });
      } catch (e) {}
    }
    input.addEventListener('input', () => {
      const c = clean(input.value);
      if (c !== input.value) input.value = c;
      touched = true; clearTimeout(timer); timer = setTimeout(check, 350);
    });
    // Đăng mới: gợi ý địa chỉ ngắn theo tên dự án (cho tới khi người dùng tự sửa)
    const nameEl = !of && box.closest('form') && $('input[name=name]', box.closest('form'));
    if (nameEl) {
      const suggest = async () => {
        if (touched || !nameEl.value.trim()) return;
        try {
          const r = await (await fetch('/api/slug-check?name=' + encodeURIComponent(nameEl.value))).json();
          if (!touched && r.suggest) { input.value = r.suggest; show(S.ok, 'ok'); }
        } catch (e) {}
      };
      let nt; nameEl.addEventListener('input', () => { clearTimeout(nt); nt = setTimeout(suggest, 450); });
      nameEl.addEventListener('change', suggest);
    }
  });
  const rf = $('#rename-form');
  if (rf) rf.addEventListener('submit', async (e) => {
    e.preventDefault();
    const st = $('.slug-status', rf);
    const to = $('input[name=slug]', rf).value.replace(/-+$/, '');
    try {
      const r = await post(api('rename'), { slug: to });
      toast(LC.slug.saved);
      setTimeout(() => { location.href = location.pathname.replace(/\/p\/[^/]+/, '/p/' + r.slug); }, 700);
    } catch (err) { st.className = 'slug-status bad'; st.textContent = E(err.message); }
  });

  /* Cài đặt quảng cáo (Chủ sở hữu) */
  const adf = $('#ads-form');
  if (adf) {
    adf.addEventListener('submit', async (e) => {
      e.preventDefault();
      const f = adf.elements;
      const body = { enabled: f.enabled.checked, hideLoggedIn: f.hideLoggedIn.checked, adsTxt: f.adsTxt.value, slots: {} };
      for (const k of ['link', 'project', 'explore']) body.slots[k] = { on: f['slot_' + k].checked, code: f['code_' + k].value };
      try { await post('/api/admin/ads', body); toast(LC.adsSaved); setTimeout(() => location.reload(), 600); }
      catch (err) { $('#ads-error').textContent = E(err.message); }
    });
    // Xem trước trong khung cách ly (không chạy mã trên trang quản trị)
    $$('[data-ad-preview]').forEach((b) => b.addEventListener('click', () => {
      const k = b.dataset.adPreview, box = $('#ad-preview-' + k);
      box.hidden = !box.hidden;
      if (box.hidden) { box.innerHTML = ''; return; }
      const fr = document.createElement('iframe');
      fr.setAttribute('sandbox', 'allow-scripts allow-popups');
      fr.srcdoc = '<!doctype html><meta charset="utf-8"><style>body{margin:0;display:flex;align-items:center;justify-content:center;min-height:100%;font-family:system-ui;color:#888}</style>' + (adf.elements['code_' + k].value || '(trống)');
      box.innerHTML = '<span class="ad-label">' + (LC.lang === 'en' ? 'Ad' : 'Quảng cáo') + '</span>';
      box.appendChild(fr);
    }));
  }

  /* Quản lý nhân sự: cấp / đổi / thu quyền */
  const stf = $('#staff-form');
  if (stf) stf.addEventListener('submit', async (e) => {
    e.preventDefault();
    $('#staff-error').textContent = '';
    try { await post('/api/admin/roles', Object.fromEntries(new FormData(stf))); toast(LC.roleGranted); setTimeout(() => location.reload(), 600); }
    catch (err) { $('#staff-error').textContent = E(err.message); }
  });
  $$('[data-role-who]').forEach((b) => b.addEventListener('click', async () => {
    if (b.dataset.confirm && !confirm(b.dataset.confirm)) return;
    b.disabled = true;
    try { await post('/api/admin/roles', { who: b.dataset.roleWho, role: b.dataset.role }); toast(LC.roleGranted); setTimeout(() => location.reload(), 600); }
    catch (err) { b.disabled = false; toast(E(err.message)); }
  }));

  const chf = $('#challenge-form');
  if (chf) {
    const submitBtn = $('#ch-submit'), cancelBtn = $('#ch-cancel'), editing = $('#ch-editing');
    const setMode = (data) => {
      chf.reset();
      chf.elements.id.value = data ? data.id : '';
      if (data) for (const k of ['emoji', 'title_vi', 'title_en', 'desc_vi', 'desc_en', 'starts', 'ends']) if (chf.elements[k]) chf.elements[k].value = data[k] || '';
      submitBtn.textContent = data ? submitBtn.dataset.save : submitBtn.dataset.create;
      cancelBtn.hidden = !data; editing.hidden = !data;
      $('#ch-editing-name').textContent = data ? (data.emoji || '') + ' ' + data.title_vi : '';
      $('#ch-error').textContent = '';
    };
    // Bấm "Sửa" ở một thử thách → đổ dữ liệu vào form phía trên để sửa
    $$('[data-ch-edit]').forEach((b) => b.addEventListener('click', () => {
      setMode(JSON.parse(b.dataset.chEdit));
      chf.scrollIntoView({ behavior: 'smooth', block: 'start' });
      chf.elements.title_vi.focus({ preventScroll: true });
    }));
    cancelBtn.addEventListener('click', () => setMode(null));
    chf.addEventListener('submit', async (e) => {
      e.preventDefault();
      $('#ch-error').textContent = '';
      try { await post('/api/admin/challenges', Object.fromEntries(new FormData(chf))); location.reload(); }
      catch (err) { $('#ch-error').textContent = E(err.message); }
    });
  }

  /* ===== Diễn đàn ===== */
  // Nút chép trong khung code
  $$('.code-copy').forEach((b) => b.addEventListener('click', async () => {
    const code = b.parentElement.querySelector('code').textContent;
    try { await navigator.clipboard.writeText(code); toast(LC.copied); } catch (e) {}
  }));

  // Trình soạn thảo: thanh công cụ, xem trước, chèn ảnh
  $$('[data-editor]').forEach((ed) => {
    const ta = ed.querySelector('textarea');
    const pv = ed.querySelector('.ed-preview');
    const wrap = (spec) => {
      const [a, b] = spec.split('|');
      const s = ta.selectionStart, e = ta.selectionEnd, sel = ta.value.slice(s, e);
      ta.setRangeText(a + sel + (b || ''), s, e, 'end');
      if (!sel) ta.selectionStart = ta.selectionEnd = s + a.length;
      ta.focus();
    };
    ed.querySelectorAll('[data-md]').forEach((b) => b.addEventListener('click', () => wrap(b.dataset.md)));
    ed.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', async () => {
      ed.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === b));
      const prev = b.dataset.tab === 'preview';
      ta.hidden = prev; pv.hidden = !prev;
      if (prev) {
        const { renderMarkdown } = await import('/md.js?v=' + (LC.v || 1));
        pv.innerHTML = renderMarkdown(ta.value || '…', { copyLabel: '⧉' });
      }
    }));
    async function upload(file) {
      if (!file || !/^image\//.test(file.type)) return;
      if (!LC.loggedIn) { location.href = LC.login; return; }
      const fd = new FormData(); fd.append('image', file);
      const ph = `![${file.name}…]()`;
      wrap(ph + '|');
      try {
        const res = await fetch('/api/forum/upload', { method: 'POST', body: fd });
        const r = await res.json();
        ta.value = ta.value.replace(ph, r.ok ? `![${file.name.replace(/[\[\]]/g, '')}](${r.url})` : '');
        if (!r.ok) toast(E(r.error));
      } catch (e) { ta.value = ta.value.replace(ph, ''); toast(E('generic')); }
    }
    const fi = ed.querySelector('.ed-img input');
    fi.addEventListener('change', () => { upload(fi.files[0]); fi.value = ''; });
    ta.addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])][0]; if (f) { e.preventDefault(); upload(f); } });
    ta.addEventListener('drop', (e) => { const f = [...(e.dataTransfer?.files || [])][0]; if (f) { e.preventDefault(); upload(f); } });
  });

  // Đăng / sửa bài
  const ff = $('#forum-form');
  if (ff) ff.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('#form-error'); err.textContent = '';
    const btn = $('#publish'); btn.disabled = true;
    const body = { category: (ff.querySelector('input[name=category]:checked') || {}).value, title: ff.title.value, body: $('#f-body').value, tags: ff.tags.value, project: ff.project.value };
    const slugE = ff.dataset.slug;
    try {
      const res = await fetch(slugE ? '/api/forum/posts/' + slugE + '/edit' : '/api/forum/posts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
      const r = await res.json().catch(() => ({}));
      if (res.status === 401) { location.href = LC.login; return; }
      if (!r.ok) { err.textContent = E(r.error); btn.disabled = false; return; }
      location.href = (LC.lang === 'en' ? '/en' : '') + '/forum/' + r.slug;
    } catch (x) { err.textContent = E('generic'); btn.disabled = false; }
  });

  const fpost = $('.f-post[data-slug]');
  if (fpost) {
    const fslug = fpost.dataset.slug;
    const fapi = (a) => '/api/forum/posts/' + fslug + '/' + a;
    const sr = $('#send-reply');
    if (sr) sr.addEventListener('click', async () => {
      const ta = $('#reply-body'); $('#form-error').textContent = '';
      sr.disabled = true;
      try { const r = await post(fapi('replies'), { body: ta.value }); location.hash = 'r-' + r.id; location.reload(); }
      catch (x) { sr.disabled = false; $('#form-error').textContent = E(x.message); }
    });
    $$('[data-vote]').forEach((b) => b.addEventListener('click', async () => {
      if (!LC.loggedIn) { location.href = LC.login; return; }
      const nb = b.querySelector('b'), was = b.classList.contains('on'), n = +nb.textContent || 0;
      b.classList.toggle('on', !was); nb.textContent = n + (was ? -1 : 1);
      try { const r = await post('/api/forum/vote/' + b.dataset.vote); b.classList.toggle('on', r.voted); nb.textContent = r.votes; }
      catch (e) { b.classList.toggle('on', was); nb.textContent = n; }
    }));
    $$('[data-solve]').forEach((b) => b.addEventListener('click', async () => { await post(fapi('solve'), { replyId: b.dataset.solve }); location.reload(); }));
    const fdel = $('[data-fdelete]');
    if (fdel) fdel.addEventListener('click', async () => { if (!confirm(LC.forumDel)) return; await post(fapi('delete')); location.href = (LC.lang === 'en' ? '/en' : '') + '/forum'; });
    $$('[data-rdelete]').forEach((b) => b.addEventListener('click', async () => { if (!confirm(LC.forumDel)) return; await post('/api/forum/replies/' + b.dataset.rdelete + '/delete'); location.reload(); }));
    const fr = $('#freport-dialog');
    let reportReply = '';
    $$('[data-freport]').forEach((b) => b.addEventListener('click', () => { reportReply = b.dataset.freport; fr.showModal(); }));
    if (fr) fr.addEventListener('close', async () => {
      if (fr.returnValue !== 'send') return;
      await post(fapi('report'), { reason: $('#freport-form').reason.value, replyId: reportReply || null });
      toast(LC.msg.reportSent);
    });
  }

  /* Quản trị */
  $$('[data-admin]').forEach((b) =>
    b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        // Nút đăng gói game: mỗi lần máy chủ chỉ đăng vài game, nên gọi lại đến khi đăng hết
        let data = await post(b.dataset.admin);
        for (let i = 0; i < 30 && data.left > 0; i++) {
          b.textContent = '⏳ ' + data.left;
          data = await post(b.dataset.admin);
        }
        location.reload();
      } catch (e) { b.disabled = false; }
    })
  );

  /* Ảnh bìa: bấm chọn, kéo thả, dán từ clipboard → xem trước, kéo để cắt, phóng to, nén gọn */
  const coverField = $('[data-cover]');
  if (coverField) {
    const box = $('.cover-box', coverField);
    const cv = $('.cover-canvas', coverField);
    const cx = cv.getContext('2d');
    const input = $('#cover', coverField);
    const tools = $('.cover-tools', coverField);
    const zoomEl = $('.cover-zoom', coverField);
    const empty = $('.cover-empty', coverField);
    const current = $('.cover-current', coverField);
    const W = cv.width, H = cv.height;
    let img = null, zoom = 1, px = 0.5, py = 0.5; // px, py: tâm phần ảnh được chọn (0..1)
    const dims = () => {
      const s = Math.max(W / img.width, H / img.height) * zoom;
      return { s, dw: img.width * s, dh: img.height * s };
    };
    function draw() {
      if (!img) return;
      const { dw, dh } = dims();
      // Giữ khung luôn nằm trong ảnh (không lộ viền đen)
      px = Math.min(1 - W / 2 / dw, Math.max(W / 2 / dw, px));
      py = Math.min(1 - H / 2 / dh, Math.max(H / 2 / dh, py));
      const x = W / 2 - px * dw;
      const y = H / 2 - py * dh;
      cx.fillStyle = '#0b0a14';
      cx.fillRect(0, 0, W, H);
      cx.drawImage(img, x, y, dw, dh);
    }
    let exportTimer;
    function exportSoon() {
      clearTimeout(exportTimer);
      exportTimer = setTimeout(exportNow, 120);
    }
    function toBlob(type, q) { return new Promise((r) => cv.toBlob(r, type, q)); }
    async function exportNow() {
      if (!img) return;
      // WebP nhẹ nhất; trình duyệt nào không hỗ trợ thì dùng JPG. Giảm chất lượng tới khi dưới 1,8 MB.
      let blob = await toBlob('image/webp', 0.82);
      if (!blob || blob.type !== 'image/webp') blob = await toBlob('image/jpeg', 0.85);
      for (let q = 0.7; blob && blob.size > 1.8 * 1048576 && q > 0.3; q -= 0.15) blob = await toBlob('image/jpeg', q);
      if (!blob) return;
      try {
        const dt = new DataTransfer();
        dt.items.add(new File([blob], 'cover.' + (blob.type === 'image/webp' ? 'webp' : 'jpg'), { type: blob.type }));
        input.files = dt.files;
      } catch (e) {}
    }
    async function load(file) {
      if (!file || !/^image\//.test(file.type)) return false;
      const url = URL.createObjectURL(file);
      const im = new Image();
      im.decoding = 'async';
      const ok = await new Promise((res) => { im.onload = () => res(true); im.onerror = () => res(false); im.src = url; });
      if (!ok || !im.width) { toast(LC.cover.bad); URL.revokeObjectURL(url); return false; }
      img = im; zoom = 1; px = py = 0.5; zoomEl.value = 1;
      cv.hidden = false;
      if (current) current.hidden = true;
      empty.hidden = true;
      tools.hidden = false;
      box.classList.add('has-img');
      const rm = $('input[name=removeCover]', coverField);
      if (rm) rm.checked = false;
      draw();
      await exportNow();
      return true;
    }
    function clear() {
      img = null;
      input.value = '';
      cv.hidden = true;
      tools.hidden = true;
      box.classList.remove('has-img');
      if (current) current.hidden = false; else empty.hidden = false;
    }
    // Chọn ảnh từ máy
    const pick = () => { const f = document.createElement('input'); f.type = 'file'; f.accept = input.accept; f.onchange = () => load(f.files[0]); f.click(); };
    box.addEventListener('click', () => { if (!img) pick(); });
    box.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
    $('.cover-change', coverField).addEventListener('click', pick);
    $('.cover-clear', coverField).addEventListener('click', clear);
    // Kéo thả file ảnh vào khung
    ['dragenter', 'dragover'].forEach((ev) => box.addEventListener(ev, (e) => { e.preventDefault(); box.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => box.addEventListener(ev, (e) => { e.preventDefault(); box.classList.remove('over'); }));
    box.addEventListener('drop', (e) => load(e.dataTransfer.files[0]));
    // Dán ảnh (chụp màn hình rồi Ctrl+V) ở bất kỳ đâu trong trang
    document.addEventListener('paste', async (e) => {
      const item = [...((e.clipboardData && e.clipboardData.items) || [])].find((i) => i.kind === 'file' && /^image\//.test(i.type));
      if (!item) return;
      e.preventDefault();
      if (await load(item.getAsFile())) { toast(LC.cover.pasted); box.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }
    });
    // Kéo để chọn phần hiển thị (chuột hoặc ngón tay)
    let drag = null;
    box.addEventListener('pointerdown', (e) => {
      if (!img) return;
      drag = { x: e.clientX, y: e.clientY, px, py };
      box.setPointerCapture(e.pointerId);
    });
    box.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const k = W / box.clientWidth;
      const { dw, dh } = dims();
      px = Math.min(1, Math.max(0, drag.px - ((e.clientX - drag.x) * k) / dw));
      py = Math.min(1, Math.max(0, drag.py - ((e.clientY - drag.y) * k) / dh));
      draw();
    });
    const end = () => { if (drag) { drag = null; exportSoon(); } };
    box.addEventListener('pointerup', end);
    box.addEventListener('pointercancel', end);
    zoomEl.addEventListener('input', () => { zoom = +zoomEl.value; draw(); exportSoon(); });
  }

  /* ===== Dán code: lọc code từ câu trả lời của AI → xem thử cách ly → lên sóng ===== */
  const Paste = (function () {
    const fence = /```[ \t]*([\w+#.-]*)[^\n]*\n([\s\S]*?)```/g;
    const looksHtml = (s) => /<!doctype html|<html[\s>]|<head[\s>]|<body[\s>]|<(div|canvas|script|style|main|section|h1|button|svg)[\s>]/i.test(s);
    const isLocal = (u) => u && !/^(https?:|\/\/|data:|blob:|#|mailto:|javascript:)/i.test(u.trim());

    function extract(text) {
      const raw = String(text || '').replace(/\r\n?/g, '\n').replace(/^﻿/, '');
      const blocks = [];
      let m;
      fence.lastIndex = 0;
      while ((m = fence.exec(raw))) blocks.push({ lang: m[1].toLowerCase(), code: m[2] });
      let html = '', css = [], js = [], cleaned = false, merged = 0;
      if (blocks.length) {
        cleaned = raw.replace(fence, '').trim().length > 0;
        const htmls = blocks.filter((b) => /^(html?|xml|xhtml|svg)$/.test(b.lang) || (!b.lang && looksHtml(b.code)) || (/^(vue|svelte|markup)$/.test(b.lang) && looksHtml(b.code)));
        css = blocks.filter((b) => /^(css|scss|style)$/.test(b.lang)).map((b) => b.code);
        js = blocks.filter((b) => /^(js|javascript|mjs)$/.test(b.lang)).map((b) => b.code);
        html = htmls.sort((a, b) => b.code.length - a.code.length)[0]?.code || '';
        merged = (html ? 1 : 0) + css.length + js.length;
        if (!html && !css.length && !js.length) return { kind: kindOf(raw, blocks), code: '' };
      } else {
        html = raw;
        // Chữ thừa trước/sau code (lời chào, giải thích của AI)
        const start = html.search(/<!doctype html|<html[\s>]/i);
        if (start > 0) { html = html.slice(start); cleaned = true; }
        const end = html.toLowerCase().lastIndexOf('</html>');
        if (end > 0 && end + 7 < html.trimEnd().length) { html = html.slice(0, end + 7); cleaned = true; }
      }
      const bad = kindOf(raw, blocks);
      if (bad) return { kind: bad, code: '' };
      // Gộp CSS / JS rời vào trang: thay <link href="style.css"> và <script src="script.js"> nếu có
      const skeleton = !html;
      if (!html) html = '<!DOCTYPE html>\n<html lang="vi">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n<title>Dự án của tôi</title>\n</head>\n<body>\n</body>\n</html>';
      for (const c of css) {
        const link = html.match(/<link\b[^>]*href=["']([^"']+\.css)["'][^>]*>/i);
        const tag = '<style>\n' + c + '\n</style>';
        if (link && isLocal(link[1])) html = html.replace(link[0], () => tag);
        else if (/<\/head>/i.test(html)) html = html.replace(/<\/head>/i, () => tag + '\n</head>');
        else html = tag + '\n' + html;
      }
      for (const c of js) {
        const s = html.match(/<script\b[^>]*src=["']([^"']+\.m?js)["'][^>]*>\s*<\/script>/i);
        const tag = '<script>\n' + c.replace(/<\/script/gi, '<\\/script') + '\n</script>';
        if (s && isLocal(s[1])) html = html.replace(s[0], () => tag);
        else if (/<\/body>/i.test(html)) html = html.replace(/<\/body>(?![\s\S]*<\/body>)/i, () => tag + '\n</body>');
        else html += '\n' + tag;
      }
      if (!looksHtml(html)) return { kind: 'nohtml', code: '' };
      if (!/<meta[^>]+charset/i.test(html)) html = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (h) => h + '\n<meta charset="utf-8">') : '<meta charset="utf-8">\n' + html;
      // File khác mà code gọi tới nhưng không có
      const missing = new Set();
      for (const r of html.matchAll(/<(?:script|img|link|audio|video|source)\b[^>]*(?:src|href)=["']([^"']+)["']/gi)) {
        if (isLocal(r[1]) && !/^\.?\/?$/.test(r[1])) missing.add(r[1].split(/[?#]/)[0]);
      }
      const title = skeleton ? '' : (html.match(/<title[^>]*>([^<]{2,80})<\/title>/i) || [])[1];
      return { kind: 'ok', code: html, cleaned, merged: merged > 1 ? merged : 0, missing: [...missing].slice(0, 5), title: title && title.trim() };
    }
    // Những loại code không chạy được trên trình duyệt
    function kindOf(raw, blocks) {
      const langs = blocks.map((b) => b.lang);
      if (/<\?php/i.test(raw) || langs.includes('php')) return 'php';
      const hasHtml = looksHtml(raw);
      if (langs.some((l) => /^(py|python)$/.test(l)) && !hasHtml) return 'python';
      if (!hasHtml && /^\s*(def |import \w+$|from \w+ import |print\()/m.test(raw)) return 'python';
      if (/require\(\s*['"](express|http|fs|path|mongoose)['"]\s*\)|from\s+['"]express['"]|\bapp\.listen\(/.test(raw) && !/<script/i.test(raw)) return 'node';
      const babelOk = /type=["']text\/babel["']|esm\.sh|unpkg\.com|cdn\.jsdelivr|importmap/i.test(raw);
      if (!babelOk && (/import\s+React\b|from\s+['"]react(-dom)?(\/client)?['"]|from\s+['"]next\//.test(raw) || langs.some((l) => /^(jsx|tsx)$/.test(l)))) return 'react';
      if (!blocks.length && !hasHtml) return 'nohtml';
      return '';
    }
    // Chạy trong khung cách ly: không có quyền đọc cookie/trang Làm Chơi.
    // Thêm bộ nhớ giả cho localStorage (khung cách ly không có) và báo lỗi về cho trang mẹ.
    const shim = '<script>(function(){try{localStorage.getItem("_")}catch(e){var m={},s={getItem:function(k){return k in m?m[k]:null},setItem:function(k,v){m[k]=String(v)},removeItem:function(k){delete m[k]},clear:function(){m={}},key:function(i){return Object.keys(m)[i]||null},get length(){return Object.keys(m).length}};try{Object.defineProperty(window,"localStorage",{value:s});Object.defineProperty(window,"sessionStorage",{value:s})}catch(_){}}var sent=0;function rep(msg,line){if(sent++<3)parent.postMessage({lcPaste:1,msg:String(msg).slice(0,200),line:line||0},"*")}window.addEventListener("error",function(e){rep(e.message||"Error",e.lineno)});window.addEventListener("unhandledrejection",function(e){rep((e.reason&&e.reason.message)||e.reason)})})();<\/script>';
    function previewDoc(code) {
      return /<head[^>]*>/i.test(code) ? code.replace(/<head[^>]*>/i, (h) => h + shim) : shim + code;
    }
    return { extract, previewDoc };
  })();

  const pasteField = $('.paste-field');
  let pasteResult = null;
  if (pasteField) {
    const P = LC.paste || {};
    const ta = $('#code');
    const note = $('#paste-note');
    const info = $('#paste-info');
    const box = $('#paste-preview');
    const frame = $('#paste-frame');
    const steps = $$('.paste-steps li', pasteField);
    const tplP = (s, v) => String(s || '').replace(/\{(\w+)\}/g, (_, k) => v[k]);
    const KEY = 'lc_paste_draft';
    const setStep = (n) => steps.forEach((li, i) => { li.classList.toggle('done', i < n); li.classList.toggle('on', i === n); });
    let errs = [];
    function showNote(kind, html) {
      note.hidden = !html;
      note.className = 'paste-note' + (kind ? ' ' + kind : '');
      note.innerHTML = html || '';
      const cp = $('[data-copy-prompt]', note);
      if (cp) cp.addEventListener('click', async () => { try { await navigator.clipboard.writeText(P.prompt); toast(LC.copied); } catch (e) {} });
    }
    const askAi = () => `<p>${P.askAi}</p><div class="paste-prompt"><span>${escH(P.prompt)}</span><button type="button" class="link-btn" data-copy-prompt>${P.copyPrompt}</button></div>`;
    function escH(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); }
    function analyse() {
      const v = ta.value;
      info.textContent = v ? tplP(P.chars, { n: v.length.toLocaleString() }) : '';
      if (!v.trim()) { pasteResult = null; showNote('', ''); box.hidden = true; setStep(0); return null; }
      const r = Paste.extract(v);
      pasteResult = r;
      if (r.kind !== 'ok') {
        box.hidden = true; setStep(0);
        showNote('err', `<p><b>${escH(E('paste_' + r.kind))}</b></p>` + (r.kind !== 'nohtml' ? askAi() : ''));
        return r;
      }
      const msgs = [];
      if (r.merged) msgs.push(escH(tplP(P.merged, { n: r.merged })));
      else if (r.cleaned) msgs.push(escH(P.cleaned));
      if (r.missing.length) msgs.push(escH(tplP(P.missing, { files: r.missing.join(', ') })));
      showNote(r.missing.length ? '' : 'ok', msgs.length ? msgs.map((x) => `<p>${x}</p>`).join('') + (r.missing.length ? askAi() : '') : '');
      const nameEl = $('#submit-form input[name=name]');
      if (r.title && nameEl && !nameEl.value) nameEl.value = r.title.slice(0, 60);
      return r;
    }
    function run() {
      clearTimeout(anaT); // không để lần kiểm tra trễ xóa mất thông báo lỗi khi chạy
      const r = analyse();
      if (!r || r.kind !== 'ok') return;
      errs = [];
      box.hidden = false;
      frame.srcdoc = Paste.previewDoc(r.code);
      setStep(2);
      track('paste_preview');
    }
    window.addEventListener('message', (e) => {
      if (e.source !== frame.contentWindow || !e.data || !e.data.lcPaste) return;
      if (errs.length) return;
      errs.push(e.data.msg);
      const extra = `<p>⚠️ ${escH(tplP(P.runError, { msg: e.data.msg }))}</p>`;
      note.hidden = false;
      note.className = 'paste-note';
      note.insertAdjacentHTML('beforeend', extra);
    });
    let saveT, anaT;
    ta.addEventListener('input', () => {
      clearTimeout(saveT); clearTimeout(anaT);
      saveT = setTimeout(() => { try { localStorage.setItem(KEY, ta.value.slice(0, 2e6)); } catch (e) {} }, 400);
      anaT = setTimeout(analyse, 300);
      if (steps[2] && steps[2].classList.contains('on')) setStep(1);
    });
    // Vừa dán xong → tự xem thử luôn
    ta.addEventListener('paste', () => setTimeout(run, 50));
    $('#paste-run').addEventListener('click', run);
    $('#paste-clip').addEventListener('click', async () => {
      try {
        const txt = await navigator.clipboard.readText();
        if (txt) { ta.value = txt; ta.dispatchEvent(new Event('input')); run(); }
      } catch (e) { toast(P.clipDenied); ta.focus(); }
    });
    $('#paste-clear').addEventListener('click', () => { ta.value = ''; ta.dispatchEvent(new Event('input')); frame.srcdoc = ''; ta.focus(); });
    $('#paste-full').addEventListener('click', () => {
      box.classList.toggle('full');
      document.body.style.overflow = box.classList.contains('full') ? 'hidden' : '';
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && box.classList.contains('full')) { box.classList.remove('full'); document.body.style.overflow = ''; } });
    // Giữ code đã dán nếu lỡ tải lại trang hoặc đăng lỗi
    try {
      const d = localStorage.getItem(KEY);
      if (d && !ta.value) { ta.value = d; analyse(); if (pasteResult && pasteResult.kind === 'ok') { setStep(1); toast(P.draft); } }
    } catch (e) {}
    pasteField.clearDraft = () => { try { localStorage.removeItem(KEY); } catch (e) {} };
  }

  /* Đăng dự án */
  const form = $('#submit-form');
  if (form) {
    const sync = () => {
      const mode = form.querySelector('input[name=mode]:checked').value;
      $$('[data-show]', form).forEach((el) => (el.hidden = el.dataset.show !== mode));
    };
    $$('input[name=mode]', form).forEach((r) => r.addEventListener('change', sync));
    sync();
    // Đo lường: người dùng bắt đầu điền form đăng (1 lần mỗi trang)
    let started = false;
    const start = () => { if (started) return; started = true; track('submit_start'); };
    form.addEventListener('focusin', start);
    form.addEventListener('change', start);
    const drop = $('#drop');
    const file = $('#file');
    const nameEl = $('#file-name');
    const show = (f) => { nameEl.textContent = f ? '✓ ' + f.name + ' · ' + (f.size / 1048576).toFixed(1) + ' MB' : ''; };
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', (e) => {
      const f = e.dataTransfer.files[0];
      if (!f) return;
      const dt = new DataTransfer();
      dt.items.add(f);
      file.files = dt.files;
      show(f);
      if (!form.name.value) form.name.value = f.name.replace(/\.(zip|html?)$/i, '').replace(/[-_]+/g, ' ');
    });
    file.addEventListener('change', () => {
      show(file.files[0]);
      if (file.files[0] && !form.name.value) form.name.value = file.files[0].name.replace(/\.(zip|html?)$/i, '').replace(/[-_]+/g, ' ');
    });

    const errEl = $('#form-error');
    const prog = $('#progress');
    const progText = $('#progress-text');
    const btn = $('#publish');
    const tpl = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => v[k]);
    let big = null; // game lớn đã gửi xong: đăng lỗi (ví dụ trùng địa chỉ) thì sửa rồi bấm lại, không phải gửi lại
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      // Khách chưa đăng nhập: code đã dán được giữ lại, đăng nhập xong quay về đây
      if (!LC.loggedIn) { location.href = LC.login; return; }
      errEl.textContent = '';
      const fd = new FormData(form);
      if (fd.get('mode') === 'paste') {
        // Code đã dán → file index.html, đi chung đường kiểm tra với "Tải file lên"
        const r = pasteField && $('#code').value.trim() ? Paste.extract($('#code').value) : null;
        if (!r) { errEl.textContent = E('paste_empty'); $('#code').focus(); return; }
        if (r.kind !== 'ok') { errEl.textContent = E('paste_' + r.kind); $('#code').scrollIntoView({ block: 'center' }); return; }
        fd.set('file', new File([r.code], 'index.html', { type: 'text/html' }));
      } else if (fd.get('mode') !== 'upload') fd.delete('file');
      if (fd.get('mode') !== 'github') fd.delete('repo');
      if (fd.get('cover') && !fd.get('cover').size) fd.delete('cover');
      btn.disabled = true;
      prog.hidden = false;
      const bf = fd.get('mode') === 'upload' ? fd.get('file') : null;
      if (isBig(bf)) {
        const same = big && big.name === bf.name && big.size === bf.size && big.lastModified === bf.lastModified;
        if (!same) {
          const showP = (p) => { prog.style.setProperty('--p', p + '%'); progText.textContent = tpl(LC.msg.uploading, { p }); };
          showP(0);
          try {
            const id = await uploadBig(bf, '', showP);
            big = { name: bf.name, size: bf.size, lastModified: bf.lastModified, id };
          } catch (err) {
            errEl.textContent = E('upload_' + (err.code || 'big_missing'));
            btn.disabled = false;
            prog.hidden = true;
            return;
          }
        }
        fd.delete('file');
        fd.set('big', big.id);
      }
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/projects?m=' + encodeURIComponent(fd.get('mode') || ''));
      xhr.upload.onprogress = (ev) => {
        if (!ev.lengthComputable) return;
        const p = Math.round((ev.loaded / ev.total) * 100);
        prog.style.setProperty('--p', p + '%');
        progText.textContent = p < 100 ? tpl(LC.msg.uploading, { p }) : LC.msg.processing;
      };
      xhr.onload = () => {
        let r = {};
        try { r = JSON.parse(xhr.responseText); } catch (err) {}
        if (r.ok) {
          if (r.skipped) toast(tpl(LC.msg.skipped, { n: r.skipped }));
          if (pasteField && pasteField.clearDraft && fd.get('mode') === 'paste') pasteField.clearDraft();
          if (r.review) { try { sessionStorage.setItem('lc_review', '1'); } catch (e) {} }
          if (r.warn && r.warn.length) { try { sessionStorage.setItem('lc_warn', '1'); } catch (e) {} }
          location.href = (LC.lang === 'en' ? '/en' : '') + '/p/' + r.slug + (r.needsBuild ? '?build=1#auto' : '?new=1');
        } else {
          if (xhr.status === 401) { location.href = LC.login; return; }
          if (r.error === 'upload_big_expired') big = null;
          showError(errEl, r);
          btn.disabled = false;
          prog.hidden = true;
        }
      };
      xhr.onerror = () => { errEl.textContent = E('generic'); btn.disabled = false; prog.hidden = true; };
      xhr.send(fd);
    });
  }
})();
