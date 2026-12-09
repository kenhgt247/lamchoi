// Làm Chơi — tương tác phía trình duyệt (không cần thư viện ngoài)
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const LC = window.LC || {};

  /* Toast */
  const toastEl = $('#toast');
  let toastTimer;
  function toast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  /* Nhớ ngôn ngữ người dùng chọn */
  $$('.lang-switch a, .tab-lang').forEach((a) =>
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
    $('#notif-read').addEventListener('click', () => {
      $$('.notif-list li.unread').forEach((li) => li.classList.remove('unread'));
      const b = $('#bell-badge'); if (b) b.remove();
    });
  }

  /* Nút chưa làm xong */
  $$('[data-soon]').forEach((b) =>
    b.addEventListener('click', (e) => {
      e.preventDefault();
      toast(LC.soon + ' ✦');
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

  /* Khám phá: lọc theo loại + tìm kiếm ngay trên trang */
  const grid = $('#grid');
  if (grid) {
    const q = $('#q');
    const empty = $('#empty');
    let cat = ($('#cats .on') || {}).dataset?.cat || 'all';
    function apply() {
      const term = (q.value || '').trim().toLowerCase();
      let shown = 0;
      $$('.card', grid).forEach((c) => {
        const ok = (cat === 'all' || c.dataset.cat === cat) && (!term || c.dataset.name.includes(term));
        c.hidden = !ok;
        if (ok) shown++;
      });
      empty.hidden = shown > 0;
    }
    $$('#cats .cat-pill').forEach((b) =>
      b.addEventListener('click', () => {
        $$('#cats .cat-pill').forEach((x) => x.classList.remove('on'));
        b.classList.add('on');
        cat = b.dataset.cat;
        const u = new URL(location.href);
        cat === 'all' ? u.searchParams.delete('cat') : u.searchParams.set('cat', cat);
        history.replaceState(null, '', u);
        apply();
      })
    );
    q.addEventListener('input', apply);
    apply();
  }

  /* Trang dự án: chạy thử trong khung cách ly (sandbox) */
  const runBtn = $('[data-run]');
  if (runBtn) {
    runBtn.addEventListener('click', () => {
      const f = document.createElement('iframe');
      f.src = runBtn.dataset.run;
      f.title = document.title;
      f.setAttribute('sandbox', 'allow-scripts allow-pointer-lock allow-popups');
      f.setAttribute('allow', 'fullscreen; autoplay; gamepad');
      f.loading = 'lazy';
      $('#stage').appendChild(f);
      $('#poster').remove();
    });
  }
  const fsBtn = $('[data-fullscreen]');
  if (fsBtn) fsBtn.addEventListener('click', () => {
    const s = $('.stage-frame');
    if (runBtn && document.body.contains(runBtn)) runBtn.click();
    s.requestFullscreen?.();
  });

  const like = $('[data-like]');
  if (like) like.addEventListener('click', () => {
    const b = like.querySelector('b');
    const on = like.classList.toggle('liked');
    const n = parseInt(b.textContent.replace(/\D/g, ''), 10) || 0;
    b.textContent = new Intl.NumberFormat(LC.lang === 'en' ? 'en-US' : 'vi-VN').format(n + (on ? 1 : -1));
  });

  const share = $('[data-share]');
  if (share) share.addEventListener('click', async () => {
    const url = location.href;
    if (navigator.share) {
      try { await navigator.share({ title: document.title, url }); return; } catch (e) { /* người dùng huỷ */ }
    }
    try { await navigator.clipboard.writeText(url); toast(LC.copied); } catch (e) { toast(url); }
  });

  /* Đăng dự án: đổi chế độ Dán link / Tải file */
  const form = $('#submit-form');
  if (form) {
    const sync = () => {
      const mode = form.querySelector('input[name=mode]:checked').value;
      $$('[data-show]', form).forEach((el) => (el.hidden = el.dataset.show !== mode));
    };
    $$('input[name=mode]', form).forEach((r) => r.addEventListener('change', sync));
    sync();
    const drop = $('#drop');
    const file = $('#file');
    const nameEl = $('#file-name');
    const show = (f) => { if (f) nameEl.textContent = '✓ ' + f.name; };
    ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
    ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
    drop.addEventListener('drop', (e) => show(e.dataTransfer.files[0]));
    file.addEventListener('change', () => show(file.files[0]));
    form.addEventListener('submit', (e) => e.preventDefault());
  }
})();
