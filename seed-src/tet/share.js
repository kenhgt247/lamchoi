// Phần dùng chung: âm thanh, thiệp chúc nhận được, hộp gửi lời chúc.
// Link thiệp: https://<game>.lamchoi.app/?tu=Bắc&den=Mẹ&l=2&d=45  (l = số thứ tự lời chúc có sẵn, d = điểm)
// Không cho gõ lời chúc tự do vào link, để không ai mượn tên miền Làm Chơi gửi nội dung xấu.
const Tet = (() => {
  const LOI = [
    ['Gia đình', ['Năm mới cả nhà mình mạnh khoẻ, cơm lúc nào cũng đủ người, chuyện gì cũng vui.', 'Con chúc ông bà, bố mẹ sống lâu, khoẻ mạnh, ngày nào cũng cười thật tươi.', 'Tết này đi đâu cũng nhớ về nhà. Chúc cả nhà một năm bình an, ấm áp.']],
    ['Bạn bè', ['Chúc bạn năm mới tiền vào như nước, buồn bay như gió, bạn bè lúc nào cũng đông vui.', 'Năm cũ qua rồi, chuyện buồn để lại. Năm mới hẹn nhau đi chơi nhiều hơn nhé!', 'Chúc bạn một năm muốn gì được nấy, ăn mãi mà không béo.']],
    ['Người thương', ['Năm mới chỉ mong hai đứa mình bình an, và Tết nào cũng được ở cạnh nhau.', 'Chúc người thương một năm thật dịu dàng, ngày nào cũng có chuyện để cười.']],
    ['Thầy cô', ['Em kính chúc thầy cô năm mới dồi dào sức khoẻ, luôn vui và yêu nghề.', 'Năm mới, em xin gửi thầy cô lời cảm ơn chân thành và lời chúc bình an.']],
    ['Đồng nghiệp', ['Chúc anh chị năm mới công việc hanh thông, thưởng nhiều, họp ít.', 'Năm mới chúc cả nhà mình khoẻ mạnh, làm đâu được đó, về nhà đúng giờ.']],
  ];
  const ALL = LOI.flatMap(([n, l]) => l.map((t) => [n, t]));
  const $el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
  const sach = (s) => String(s || '').normalize('NFC').replace(/https?:\S*/gi, '').replace(/\d{5,}/g, '').replace(/[^\p{L}\p{M}\p{N}\s'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);
  const nho = { get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const q = new URLSearchParams(location.search.length > 1 ? location.search : location.hash.slice(1));
  const nhan = q.get('tu') ? { tu: sach(q.get('tu')) || 'Một người bạn', den: sach(q.get('den')), loi: ALL[+q.get('l')] ? +q.get('l') : 0, d: Math.max(0, Math.min(99999, parseInt(q.get('d'), 10) || 0)) } : null;
  let cfg = {};

  /* ----- Âm thanh ----- */
  let ac, tat = nho.get('tet-tat') === '1';
  function ctx() { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); return ac; }
  function note(f, d = .3, v = .12, t = 0, type = 'triangle') {
    if (tat) return;
    try {
      const a = ctx(), o = a.createOscillator(), g = a.createGain(), s = a.currentTime + t;
      o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, s); g.gain.exponentialRampToValueAtTime(v, s + .008); g.gain.exponentialRampToValueAtTime(.0001, s + d);
      o.connect(g); g.connect(a.destination); o.start(s); o.stop(s + d + .02);
    } catch (e) {}
  }
  const dan = (fs, b = .09, v = .11) => fs.forEach((f, i) => note(f, .4, v, i * b)); // gảy như đàn tranh
  const vui = () => dan([523, 587, 698, 784, 880, 1047]);
  function loa() {
    const b = $el('<button class="loa" type="button"></button>');
    const ve = () => { b.setAttribute('aria-label', tat ? 'Bật tiếng' : 'Tắt tiếng'); b.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/>${tat ? '<path d="M17 9l5 6M22 9l-5 6"/>' : '<path d="M17 9q2 3 0 6M20 6q4 6 0 12"/>'}</svg>`; };
    b.onclick = () => { tat = !tat; nho.set('tet-tat', tat ? '1' : '0'); ve(); }; ve(); return b;
  }

  /* ----- Đo lường (chỉ khi mở thẳng game, không nằm trong khung của lamchoi.com) ----- */
  const rieng = (() => { try { return window.self === window.top; } catch (e) { return false; } })();
  const tren = /\.lamchoi\.(app|localhost)$/.test(location.hostname);
  function dem(viec) { if (rieng && tren) try { fetch('/api/tet', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ e: viec }) }).catch(() => {}); } catch (e) {} }
  let daDem = false;
  const choi = () => { if (!daDem) { daDem = true; dem('play'); } };

  /* ----- Link ----- */
  function link(o) {
    const goc = tren ? location.origin : `https://${cfg.slug}.lamchoi.app`;
    const p = new URLSearchParams({ tu: o.tu }); if (o.den) p.set('den', o.den); p.set('l', o.l); if (o.d) p.set('d', o.d);
    return `${goc}/?${p}`;
  }

  /* ----- Thiệp nhận được ----- */
  function moThiep() {
    if (!nhan) return;
    const lop = $el('<div class="tet-lop" role="dialog" aria-modal="true" aria-label="Thiệp chúc Tết"></div>');
    const bao = $el(`<button class="tet-bao" type="button"><div class="hinh">${ART.lixi}</div><b></b><span class="nut">Mở lì xì</span></button>`);
    bao.querySelector('b').textContent = `${nhan.tu} gửi ${nhan.den || 'bạn'} một lời chúc Tết`;
    bao.onclick = () => {
      dem('open'); vui(); bao.remove();
      const t = $el(`<div class="tet-thiep"><div class="dao">${ART.dao}</div><p class="cho"></p><p class="loi"></p><p class="ky"></p><p class="do"></p><div class="hang"><button class="nut" type="button"></button></div></div>`);
      t.querySelector('.cho').textContent = nhan.den ? `Gửi ${nhan.den},` : 'Gửi bạn,';
      t.querySelector('.loi').textContent = ALL[nhan.loi][1];
      t.querySelector('.ky').textContent = nhan.tu;
      const d = cfg.do && cfg.do(nhan); t.querySelector('.do').textContent = d || ''; t.querySelector('.do').hidden = !d;
      const b = t.querySelector('button'); b.textContent = cfg.nutChoi || 'Chơi ngay';
      b.onclick = () => { lop.remove(); if (cfg.batDau) cfg.batDau(nhan); };
      lop.append(t); b.focus({ preventScroll: true });
    };
    lop.append(bao); document.body.append(lop);
  }

  /* ----- Gửi lời chúc ----- */
  function gui({ d = 0, den = '' } = {}) {
    const truoc = document.activeElement;
    let nhom = 0, i = 0;
    const lop = $el(`<div class="tet-lop" role="dialog" aria-modal="true" aria-label="Gửi lời chúc Tết"><div class="tet-gui">
      <div class="dau"><h2>Gửi lời chúc Tết</h2><button class="dong" type="button" aria-label="Đóng">✕</button></div>
      <div class="doi"><label>Tên bạn<input id="tet-tu" maxlength="24" autocomplete="given-name" placeholder="Bắc"></label><label>Gửi tới<input id="tet-den" maxlength="24" autocomplete="off" placeholder="Mẹ"></label></div>
      <div class="nhom">${LOI.map(([n], k) => `<button type="button" data-k="${k}">${n}</button>`).join('')}</div>
      <div class="xem"><p></p><button type="button" class="khac">Đổi câu khác</button></div>
      <div class="hang"><button class="nut chinh" type="button"></button><div class="hai"><button class="nut phu chep" type="button">Chép link</button><button class="nut phu fb" type="button">Facebook</button></div></div>
      <p class="bao" role="status"></p></div></div>`);
    const $ = (s) => lop.querySelector(s), tu = $('#tet-tu'), toi = $('#tet-den');
    tu.value = nho.get('tet-ten'); toi.value = den || (nhan ? nhan.tu : '');
    const quyen = document.permissionsPolicy || document.featurePolicy;
    const coChiaSe = !!navigator.share && (rieng || !!(quyen && quyen.allowsFeature && quyen.allowsFeature('web-share')));
    $('.chinh').textContent = coChiaSe ? 'Gửi qua Zalo, Messenger…' : 'Chép lời chúc để gửi Zalo';
    $('.chep').hidden = !coChiaSe; if (!coChiaSe) $('.hai').style.gridTemplateColumns = '1fr';
    const ve = () => { lop.querySelectorAll('[data-k]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.k === nhom)); $('.xem p').textContent = LOI[nhom][1][i]; };
    ve();
    const dong = () => { lop.remove(); removeEventListener('keydown', esc, true); if (truoc && truoc.focus) truoc.focus({ preventScroll: true }); };
    const esc = (e) => { e.stopPropagation(); if (e.key === 'Escape') dong(); };
    addEventListener('keydown', esc, true);
    $('.dong').onclick = dong;
    lop.querySelectorAll('[data-k]').forEach((b) => (b.onclick = () => { nhom = +b.dataset.k; i = 0; ve(); }));
    $('.khac').onclick = () => { i = (i + 1) % LOI[nhom][1].length; ve(); };
    const lay = () => {
      const t = sach(tu.value); if (!t) { $('.bao').textContent = 'Bạn điền tên mình để người nhận biết ai gửi nhé.'; tu.focus(); return null; }
      nho.set('tet-ten', t);
      const n = sach(toi.value), l = ALL.findIndex((x) => x[1] === LOI[nhom][1][i]);
      const url = link({ tu: t, den: n, l, d });
      return { url, text: `${t} gửi ${n || 'bạn'} một lời chúc Tết. Mở ra xem nhé:` };
    };
    async function chep(s, ok) {
      let xong = false;
      try { await navigator.clipboard.writeText(s); xong = true; } catch (e) {
        const a = document.createElement('textarea'); a.value = s; a.style.cssText = 'position:fixed;opacity:0'; lop.append(a); a.select(); try { xong = document.execCommand('copy'); } catch (e2) {} a.remove();
      }
      if (xong) { dem('share'); $('.bao').textContent = ok; return; }
      $('.bao').textContent = 'Giữ vào dòng dưới để chép:'; const a = $el('<input readonly>'); a.value = s; $('.bao').after(a); a.select();
    }
    const OK = 'Đã chép. Mở Zalo rồi dán vào khung chat là xong!';
    $('.chinh').onclick = async () => {
      const x = lay(); if (!x) return;
      if (!coChiaSe) return chep(`${x.text} ${x.url}`, OK);
      try { await navigator.share({ text: x.text, url: x.url }); dem('share'); $('.bao').textContent = 'Đã gửi! Gửi thêm cho người khác nhé.'; toi.value = ''; } catch (e) { if (e.name !== 'AbortError') chep(`${x.text} ${x.url}`, OK); }
    };
    $('.chep').onclick = () => { const x = lay(); if (x) chep(x.url, OK); };
    $('.fb').onclick = () => { const x = lay(); if (!x) return; dem('share'); window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(x.url), '_blank', 'noopener'); };
    document.body.append(lop);
  }
  function hoa(n = 10) { const h = $el('<div class="tet-hoa" aria-hidden="true"></div>'); for (let i = 0; i < n; i++) { const p = document.createElement('i'); const t = 9 + Math.random() * 9; p.style.cssText = `left:${Math.random() * 100}%;animation-duration:${t}s;animation-delay:-${Math.random() * t}s;opacity:${.4 + Math.random() * .5}`; h.append(p); } document.body.prepend(h); }
  function diem(score, unit) { try { if (window.parent !== window) window.parent.postMessage({ lamchoi: 'score', score, low: false, unit }, '*'); } catch (e) {} }
  const LAM = '<a class="tet-lam" href="https://lamchoi.com/guide" target="_blank" rel="noopener">Game này làm bằng AI. Bạn cũng làm được, xem cách làm</a>';
  return { note, dan, vui, loa, gui, hoa, diem, choi, nho, sach, nhan, LAM, chay(c) { cfg = c; moThiep(); } };
})();
