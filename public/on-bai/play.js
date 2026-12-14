// Làm Chơi · Game ôn bài: 3 kiểu chơi (Đố vui, Đua xe, Lật thẻ) từ cùng một bộ câu hỏi của thầy cô.
// Trang máy chủ đặt sẵn window.OB = { code, title, by, style, items:[{q,a,w,g}], preview, api, home, s:{chữ} }
(function () {
  'use strict';
  var OB = window.OB || {}, S = OB.s || {}, ITEMS = (OB.items || []).filter(function (x) { return x && x.q && x.a; });
  var STYLES = ['quiz', 'race', 'cards'];
  var EMO = { quiz: '🧠', race: '🏎️', cards: '🃏' };
  var SHAPES = ['▲', '◆', '●', '■', '★', '♥'];
  var $ = function (s, r) { return (r || document).querySelector(s); };
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function tr(k, v) { var s = S[k] == null ? k : String(S[k]); if (v) s = s.replace(/\{(\w+)\}/g, function (_, x) { return v[x] != null ? v[x] : ''; }); return s; }
  var shuffle = function (a) { for (var i = a.length - 1; i > 0; i--) { var j = (Math.random() * (i + 1)) | 0, t = a[i]; a[i] = a[j]; a[j] = t; } return a; };
  var sample = function (a, n) { return shuffle(a.slice()).slice(0, n); };

  /* ---------- Âm thanh ---------- */
  var ac = null, muted = false;
  try { muted = localStorage.getItem('lc-mute') === '1'; } catch (e) {}
  function tone(f, d, type, v, when) {
    if (muted) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === 'suspended') ac.resume();
      var t = ac.currentTime + (when || 0), o = ac.createOscillator(), g = ac.createGain();
      o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(v || 0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + (d || 0.12));
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + (d || 0.12) + 0.03);
    } catch (e) {}
  }
  var SFX = {
    tap: function () { tone(700, 0.05, 'triangle', 0.07); },
    ok: function () { tone(660, 0.1, 'triangle'); tone(990, 0.16, 'triangle', 0.13, 0.08); },
    bad: function () { tone(220, 0.18, 'square', 0.05); tone(160, 0.22, 'square', 0.05, 0.1); },
    win: function () { [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.2, 'triangle', 0.13, i * 0.11); }); },
    flip: function () { tone(520 + Math.random() * 200, 0.06, 'sine', 0.08); },
    tick: function () { tone(1200, 0.03, 'square', 0.03); },
  };
  function sound(k) { if (SFX[k]) SFX[k](); }
  function vibrate(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) {} }
  function restart(e, cls) { if (!e) return; e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }
  function floatText(text, x, y, color) {
    var d = el('div', 'fx', text); d.style.left = x - 20 + 'px'; d.style.top = y - 20 + 'px'; d.style.color = color || '#fff';
    document.body.appendChild(d); setTimeout(function () { d.remove(); }, 950);
  }
  function confetti() {
    var cv = el('canvas', 'fxcv'); document.body.appendChild(cv);
    var dpr = Math.min(2, window.devicePixelRatio || 1); cv.width = innerWidth * dpr; cv.height = innerHeight * dpr;
    var x = null; try { x = cv.getContext('2d'); } catch (e) {}
    if (!x) { cv.remove(); return; }
    var cols = ['#f43f5e', '#facc15', '#22c55e', '#3b82f6', '#a855f7', '#fb923c'];
    var ps = []; for (var i = 0; i < 130; i++) ps.push({ x: cv.width / 2 + (Math.random() - 0.5) * cv.width * 0.3, y: cv.height * 0.35, vx: (Math.random() - 0.5) * 18 * dpr, vy: (-Math.random() * 16 - 6) * dpr, r: Math.random() * 6, c: cols[i % 6], s: (4 + Math.random() * 5) * dpr });
    var f = 0;
    (function step() {
      x.clearRect(0, 0, cv.width, cv.height);
      ps.forEach(function (p) { p.vy += 0.6 * dpr; p.x += p.vx; p.y += p.vy; p.vx *= 0.99; p.r += 0.2; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); });
      if (++f < 110) requestAnimationFrame(step); else cv.remove();
    })();
  }
  /** Thu nhỏ chữ cho vừa khung */
  function fit(node, max, min) {
    var s = max; node.style.fontSize = s + 'px';
    var box = node.parentElement;
    var cs = window.getComputedStyle ? getComputedStyle(box) : null;
    var pv = cs ? (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) : 0;
    var ph = cs ? (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0) : 0;
    var H = box.clientHeight - pv, W = box.clientWidth - ph;
    if (H <= 0 || W <= 0) return;
    while (s > min && (node.scrollHeight > H + 1 || node.scrollWidth > W + 1)) { s -= 1; node.style.fontSize = s + 'px'; }
  }

  /* ---------- Đáp án để chọn ---------- */
  var POOL = ITEMS.map(function (x) { return x.a; });
  function optionsFor(it) {
    var wrong = it.w && it.w.length ? sample(it.w, Math.min(3, it.w.length)) : [];
    if (!wrong.length) {
      // Thầy cô chỉ ghi đáp án đúng: lấy đáp án của câu khác làm đáp án nhiễu
      var seen = {}; seen[it.a.toLowerCase()] = 1;
      wrong = shuffle(POOL.slice()).filter(function (a) { var k = a.toLowerCase(); if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 3);
    }
    return shuffle([it.a].concat(wrong));
  }

  /* ---------- Khung trang ---------- */
  var app = el('div', 'app'); document.body.appendChild(app);
  var ov = el('div', 'ov'); ov.hidden = true; document.body.appendChild(ov);
  if (OB.preview) document.body.appendChild(el('div', 'preview-tag', tr('preview')));
  var style = STYLES.indexOf(OB.style) >= 0 ? OB.style : 'quiz';
  var playerName = '';
  try { playerName = localStorage.getItem('lc-ob-name') || ''; } catch (e) {}
  var timers = [];
  function later(fn, ms) { var id = setTimeout(fn, ms); timers.push(id); return id; }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; if (raf) cancelAnimationFrame(raf); raf = 0; }
  var raf = 0;

  function topBar(right) {
    var top = el('div', 'top');
    var t = el('div', 'title', OB.title || ''); top.appendChild(t);
    (right || []).forEach(function (n) { top.appendChild(n); });
    var m = el('button', 'ibtn'); m.type = 'button'; m.setAttribute('aria-label', 'sound');
    var paint = function () { m.textContent = muted ? '🔇' : '🔊'; }; paint();
    m.onclick = function () { muted = !muted; try { localStorage.setItem('lc-mute', muted ? '1' : '0'); } catch (e) {} paint(); sound('tap'); };
    top.appendChild(m);
    return top;
  }

  /* ---------- Màn hình bắt đầu ---------- */
  function startScreen() {
    clearTimers();
    document.body.className = 's-' + style;
    app.replaceChildren();
    var c = el('div', 'ovc');
    var tag = el('span', 'tag', OB.code ? tr('codeTag', { code: OB.code }) : tr('tag'));
    c.appendChild(tag);
    c.appendChild(el('div', 'big', EMO[style]));
    c.appendChild(el('h1', '', OB.title || ''));
    var meta = tr('count', { n: ITEMS.length }) + (OB.by ? ' · ' + tr('by', { name: OB.by }) : '');
    c.appendChild(el('div', 'by', meta));
    var styles = el('div', 'styles');
    STYLES.forEach(function (k) {
      var b = el('button'); b.type = 'button'; b.className = k === style ? 'on' : '';
      var em = el('b', '', EMO[k]); b.appendChild(em); b.appendChild(document.createTextNode(tr('style_' + k)));
      b.onclick = function () { style = k; sound('tap'); startScreen(); };
      styles.appendChild(b);
    });
    c.appendChild(styles);
    c.appendChild(el('p', 'small', tr('help_' + style)));
    var lab = el('label', 'nm', tr('nameLabel')); lab.htmlFor = 'ob-name';
    var inp = el('input', 'nm'); inp.id = 'ob-name'; inp.maxLength = 40; inp.placeholder = tr('namePh'); inp.value = playerName; inp.autocomplete = 'off';
    if (!OB.preview) { c.appendChild(lab); c.appendChild(inp); }
    var row = el('div', 'row'), go = el('button', 'btn', tr('start')); go.type = 'button';
    go.onclick = function () {
      playerName = inp.value.replace(/\s+/g, ' ').trim().slice(0, 40);
      try { localStorage.setItem('lc-ob-name', playerName); } catch (e) {}
      sound('tap'); ov.hidden = true; begin();
    };
    inp.onkeydown = function (e) { if (e.key === 'Enter') go.click(); };
    row.appendChild(go); c.appendChild(row);
    if (OB.home) { var h = el('a', 'small', tr('home')); h.href = OB.home; h.style.display = 'inline-block'; h.style.marginTop = '12px'; h.style.color = '#8a8fb3'; c.appendChild(h); }
    ov.replaceChildren(c); ov.hidden = false;
  }

  /* ---------- Kết thúc ---------- */
  function finish(r) {
    // r = { correct, total, secs, wrong:[chỉ số câu], big, title, score, scoreLabel, extra }
    clearTimers();
    var ratio = r.total ? r.correct / r.total : 0;
    var stars = r.stars != null ? r.stars : ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : ratio > 0 ? 1 : 0;
    if (stars >= 2) { sound('win'); confetti(); }
    var c = el('div', 'ovc');
    c.appendChild(el('div', 'big', r.big || (stars === 3 ? '🏆' : stars === 2 ? '🎉' : '💪')));
    c.appendChild(el('h1', '', r.title || (stars === 3 ? tr('great') : stars === 2 ? tr('good') : tr('tryAgain'))));
    c.appendChild(el('div', 'stars', '★★★'.slice(0, stars) + '☆☆☆'.slice(0, 3 - stars)));
    c.appendChild(el('div', 'score', r.score != null ? String(r.score) : r.correct + '/' + r.total));
    c.appendChild(el('div', 'sub', r.scoreLabel || tr('correctLabel', { secs: r.secs })));
    var sent = el('div', 'sent'); c.appendChild(sent);
    var row = el('div', 'row');
    var again = el('button', 'btn', tr('again')); again.type = 'button'; again.onclick = function () { sound('tap'); ov.hidden = true; begin(); };
    var other = el('button', 'btn alt', tr('otherStyle')); other.type = 'button'; other.onclick = function () { sound('tap'); startScreen(); };
    row.appendChild(again); row.appendChild(other); c.appendChild(row);
    var wrong = (r.wrong || []).filter(function (i, k, a) { return a.indexOf(i) === k; });
    if (wrong.length) {
      var rv = el('button', 'btn alt sm', tr('review', { n: wrong.length })); rv.type = 'button'; rv.style.marginTop = '10px';
      var list = el('ul', 'review'); list.hidden = true;
      wrong.forEach(function (i) {
        var it = ITEMS[i]; if (!it) return;
        var li = el('li'); li.appendChild(el('b', '', it.q));
        li.appendChild(document.createTextNode(tr('answerIs') + ' ')); li.appendChild(el('span', '', it.a));
        if (it.g) li.appendChild(el('em', '', it.g));
        list.appendChild(li);
      });
      rv.onclick = function () { list.hidden = !list.hidden; };
      c.appendChild(rv); c.appendChild(list);
    }
    ov.replaceChildren(c); ov.hidden = false;
    // Gửi kết quả cho thầy cô (chơi thử thì không gửi)
    if (!OB.preview && OB.api && OB.code) {
      sent.textContent = tr('sending');
      fetch(OB.api, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: OB.code, name: playerName, style: style, correct: r.correct, total: r.total, secs: r.secs, wrong: wrong.slice(0, 100) }) })
        .then(function (res) { return res.json(); })
        .then(function (d) { sent.textContent = d && d.ok ? (playerName ? tr('sent') : tr('sentNoName')) : tr('sendFail'); })
        .catch(function () { sent.textContent = tr('sendFail'); });
    }
  }

  function begin() {
    clearTimers();
    document.body.className = 's-' + style;
    app.replaceChildren();
    if (style === 'race') race(); else if (style === 'cards') cards(); else quiz();
  }

  /* ---------- Một câu hỏi trắc nghiệm (dùng cho Đố vui và Đua xe) ---------- */
  function askCard(stage, it, label) {
    var card = el('div', 'qcard');
    if (label) card.appendChild(el('div', 'qn', label));
    var qt = el('div', 'qt', it.q); card.appendChild(qt);
    stage.appendChild(card);
    return { card: card, qt: qt };
  }
  function choiceGrid(stage, it, onPick) {
    var opts = optionsFor(it), grid = el('div', 'choices' + (opts.length <= 2 && opts.some(function (o) { return o.length > 26; }) ? ' c1' : ''));
    opts.forEach(function (o, k) {
      var b = el('button', 'choice'); b.type = 'button';
      b.appendChild(el('span', 'sh', SHAPES[k % SHAPES.length])); b.appendChild(el('span', '', o));
      b.onclick = function (e) {
        if (grid.classList.contains('done')) return;
        grid.classList.add('done');
        var ok = o === it.a;
        [].forEach.call(grid.children, function (x, j) { x.disabled = true; if (opts[j] === it.a) x.classList.add('ok'); });
        if (!ok) b.classList.add('bad');
        onPick(ok, b, e);
      };
      grid.appendChild(b);
    });
    stage.appendChild(grid);
    return grid;
  }
  function timeUp(grid, it) {
    grid.classList.add('done');
    [].forEach.call(grid.children, function (x) { x.disabled = true; if (x.lastChild.textContent === it.a) x.classList.add('ok'); });
  }

  /* ---------- 1) Đố vui: có giờ, điểm thưởng khi trả lời nhanh, chuỗi đúng 🔥 ---------- */
  function quiz() {
    var order = shuffle(ITEMS.map(function (_, i) { return i; })), n = order.length;
    var i = 0, points = 0, correct = 0, streak = 0, wrong = [], t0 = Date.now();
    var pts = el('span', 'pill', '⭐ 0'), qn = el('span', 'pill', '1/' + n);
    app.appendChild(topBar([qn, pts]));
    var bar = el('div', 'bar time'), fill = el('i'); bar.appendChild(fill); app.appendChild(bar);
    var stage = el('div', 'stage'); app.appendChild(stage);
    function next() {
      if (i >= n) return end();
      var idx = order[i], it = ITEMS[idx];
      stage.replaceChildren(); qn.textContent = (i + 1) + '/' + n;
      var limit = Math.min(45, 15 + Math.round((it.q.length + (it.w || []).join('').length) / 12)) * 1000, start = Date.now();
      if (streak >= 2) stage.appendChild(el('div', 'streak', '🔥 ' + streak));
      var q = askCard(stage, it, tr('qLabel', { i: i + 1, n: n }));
      var grid = choiceGrid(stage, it, function (ok, b, e) {
        cancelAnimationFrame(raf);
        if (ok) {
          var gain = 100 + Math.round(100 * Math.max(0, 1 - (Date.now() - start) / limit)) + Math.min(streak, 5) * 10;
          points += gain; correct++; streak++; sound('ok');
          floatText('+' + gain, e && e.clientX ? e.clientX : innerWidth / 2, e && e.clientY ? e.clientY : innerHeight / 2, '#fde047');
        } else { streak = 0; wrong.push(idx); sound('bad'); vibrate(80); restart(q.card, 'shake'); }
        pts.textContent = '⭐ ' + points;
        after(ok, it);
      });
      fit(q.qt, innerWidth > 900 && innerHeight > 700 ? 34 : innerWidth < 520 ? 21 : 26, 14);
      fill.style.width = '100%'; bar.classList.remove('low');
      var lastTick = 0;
      (function step() {
        var left = Math.max(0, 1 - (Date.now() - start) / limit);
        fill.style.width = left * 100 + '%';
        if (left < 0.25) { bar.classList.add('low'); var s = Math.ceil(left * limit / 1000); if (s !== lastTick) { lastTick = s; sound('tick'); } }
        if (left <= 0) { streak = 0; wrong.push(idx); timeUp(grid, it); sound('bad'); floatText(tr('timeUp'), innerWidth / 2 - 40, innerHeight / 2, '#fecaca'); after(false, it); return; }
        raf = requestAnimationFrame(step);
      })();
    }
    function after(ok, it) {
      if (it.g) stage.appendChild(el('div', 'why', (ok ? '✅ ' : '💡 ') + it.g));
      if (ok && !it.g) { later(function () { i++; next(); }, 900); return; }
      var row = el('div', 'nextrow'), nb = el('button', 'btn', i + 1 < n ? tr('next') : tr('seeResult')); nb.type = 'button';
      nb.onclick = function () { sound('tap'); i++; next(); };
      row.appendChild(nb); stage.appendChild(row);
      if (ok) later(function () { if (nb.isConnected) nb.click(); }, 4000);
    }
    function end() {
      fill.style.width = '0';
      finish({ correct: correct, total: n, secs: Math.round((Date.now() - t0) / 1000), wrong: wrong, score: points, scoreLabel: tr('quizLabel', { c: correct, n: n }) });
    }
    next();
  }

  /* ---------- 2) Đua xe: trả lời đúng thì xe tăng tốc, sai thì xe quay vòng và câu đó quay lại sau ---------- */
  function race() {
    var n = ITEMS.length, queue = shuffle(ITEMS.map(function (_, i) { return i; }));
    var done = 0, firstTry = 0, missed = {}, wrong = [], t0 = Date.now(), finished = false;
    var avgLen = ITEMS.reduce(function (s, x) { return s + x.q.length; }, 0) / n;
    var per = Math.max(4.5, Math.min(14, 3 + avgLen / 9)); // giây cho mỗi câu, câu dài thì xe máy chạy chậm hơn
    var bots = [
      { car: '🚙', name: tr('bot1'), secs: per * n * 0.82 },
      { car: '🚕', name: tr('bot2'), secs: per * n * 1.05 },
      { car: '🚜', name: tr('bot3'), secs: per * n * 1.45 },
    ];
    var pos = el('span', 'pill', '0/' + n);
    app.appendChild(topBar([pos]));
    var stage = el('div', 'stage race'); app.appendChild(stage);
    var track = el('div', 'track'); track.appendChild(el('div', 'finish')); track.appendChild(el('div', 'flag', '🏁'));
    function lane(car, name, me) {
      var l = el('div', 'lane' + (me ? ' me' : '')), c = el('div', 'car'), i = el('i', '', car);
      c.appendChild(i); c.appendChild(el('small', '', name)); l.appendChild(c); track.appendChild(l); return c;
    }
    var meCar = lane('🏎️', playerName || tr('you'), true);
    bots.forEach(function (b) { b.el = lane(b.car, b.name); b.done = 0; });
    stage.appendChild(track);
    var qbox = el('div'); qbox.style.display = 'flex'; qbox.style.flexDirection = 'column'; qbox.style.gap = '12px';
    stage.appendChild(qbox);
    function place(c, frac) { c.style.left = 'calc(' + (frac * 100).toFixed(2) + '% - ' + (frac * 52).toFixed(1) + 'px)'; }
    var started = Date.now();
    (function tick() {
      var t = (Date.now() - started) / 1000;
      bots.forEach(function (b) { var f = Math.min(1, t / b.secs); if (f >= 1 && !b.done) b.done = Date.now(); b.el.style.transition = 'none'; place(b.el, f); });
      if (!finished) raf = requestAnimationFrame(tick);
    })();
    place(meCar, 0);
    function next() {
      if (done >= n) return end();
      var idx = queue.shift(), it = ITEMS[idx];
      qbox.replaceChildren();
      var q = askCard(qbox, it, missed[idx] ? tr('retry') : null);
      choiceGrid(qbox, it, function (ok) {
        if (ok) {
          done++; if (!missed[idx]) firstTry++;
          sound('ok'); place(meCar, done / n); restart(meCar, 'boost'); track.classList.add('fast');
          later(function () { track.classList.remove('fast'); }, 700);
          pos.textContent = done + '/' + n;
          later(next, it.g ? 1600 : 750);
          if (it.g) qbox.appendChild(el('div', 'why', '✅ ' + it.g));
        } else {
          if (!missed[idx]) { missed[idx] = 1; wrong.push(idx); }
          sound('bad'); vibrate(80); restart(meCar, 'spin'); restart(q.card, 'shake');
          queue.splice(Math.min(queue.length, 2 + ((Math.random() * 3) | 0)), 0, idx);
          if (it.g) qbox.appendChild(el('div', 'why', '💡 ' + it.g));
          later(next, it.g ? 2600 : 1500);
        }
      });
      fit(q.qt, innerWidth < 520 ? 19 : innerWidth > 900 && innerHeight > 700 ? 28 : 22, 13);
    }
    function end() {
      finished = true;
      var me = Date.now(), rank = 1 + bots.filter(function (b) { return b.done && b.done < me; }).length;
      var medal = ['🥇', '🥈', '🥉', '🏅'][rank - 1];
      later(function () {
        finish({ correct: firstTry, total: n, secs: Math.round((me - t0) / 1000), wrong: wrong, big: medal, title: tr('place', { n: rank }), stars: rank === 1 ? 3 : rank === 2 ? 2 : 1, score: firstTry + '/' + n, scoreLabel: tr('raceLabel', { secs: Math.round((me - t0) / 1000) }) });
      }, 700);
    }
    next();
  }

  /* ---------- 3) Lật thẻ: tìm cặp câu hỏi ↔ đáp án ---------- */
  function cards() {
    var wide = innerWidth >= 700 && innerHeight >= 560;
    var k = Math.min(ITEMS.length, wide ? 8 : 6);
    var pick = sample(ITEMS.map(function (_, i) { return i; }), k);
    var deck = shuffle(pick.map(function (i) { return { i: i, t: ITEMS[i].q, ans: false }; }).concat(pick.map(function (i) { return { i: i, t: ITEMS[i].a, ans: true }; })));
    var moves = 0, got = 0, open = [], busy = false, t0 = Date.now();
    var mv = el('span', 'pill', tr('moves', { n: 0 })), pr = el('span', 'pill', '0/' + k);
    app.appendChild(topBar([pr, mv]));
    var stage = el('div', 'stage'); app.appendChild(stage);
    var lg = el('div', 'legend'); var a = el('span'); a.appendChild(el('i')); a.appendChild(document.createTextNode(tr('legendQ')));
    var b = el('span'); b.appendChild(el('i', 'a')); b.appendChild(document.createTextNode(tr('legendA'))); lg.appendChild(a); lg.appendChild(b);
    stage.appendChild(lg);
    var grid = el('div', 'grid'); stage.appendChild(grid);
    var cols = deck.length <= 12 ? (innerWidth > innerHeight ? 4 : 3) : (innerWidth > innerHeight ? 4 : 4);
    if (deck.length <= 12 && innerWidth > innerHeight * 1.3) cols = 6;
    if (deck.length === 16 && innerWidth > innerHeight * 1.3) cols = 8;
    if (deck.length < 6) cols = Math.min(cols, deck.length);
    var rows = Math.ceil(deck.length / cols);
    grid.style.gridTemplateColumns = 'repeat(' + cols + ',1fr)';
    function sizeGrid() {
      var h = stage.clientHeight - lg.offsetHeight - 14;
      grid.style.gridTemplateRows = 'repeat(' + rows + ',' + Math.max(56, Math.floor((h - (rows - 1) * 10) / rows)) + 'px)';
    }
    var nodes = deck.map(function (d) {
      var c = el('button', 'card' + (d.ans ? ' ans' : '')); c.type = 'button';
      var inn = el('div', 'in'), back = el('div', 'b', d.ans ? '💡' : '❓'), face = el('div', 'f'), tx = el('div', '', d.t);
      face.appendChild(tx); inn.appendChild(back); inn.appendChild(face); c.appendChild(inn);
      c.onclick = function () { flip(c, d); };
      c._tx = tx; grid.appendChild(c); return c;
    });
    sizeGrid();
    function fitAll() { nodes.forEach(function (c) { fit(c._tx, wide ? 20 : 17, 9); }); }
    fitAll();
    if (window.requestAnimationFrame) requestAnimationFrame(fitAll);
    function flip(c, d) {
      if (busy || c.classList.contains('open') || c.classList.contains('gone')) return;
      sound('flip'); c.classList.add('open'); open.push({ c: c, d: d });
      fit(c._tx, wide ? 20 : 17, 9);
      // vừa lật xong mới đo được chữ
      if (open.length < 2) return;
      moves++; mv.textContent = tr('moves', { n: moves });
      var x = open[0], y = open[1]; open = [];
      if (x.d.i === y.d.i && x.d.ans !== y.d.ans) {
        got++; pr.textContent = got + '/' + k;
        later(function () { x.c.classList.add('gone'); y.c.classList.add('gone'); sound('ok'); }, 250);
        if (got === k) later(end, 900);
      } else {
        busy = true; x.c.classList.add('miss'); y.c.classList.add('miss'); sound('bad');
        later(function () { [x.c, y.c].forEach(function (z) { z.classList.remove('open', 'miss'); }); busy = false; }, 1100);
      }
    }
    function end() {
      var secs = Math.round((Date.now() - t0) / 1000), best = k, stars = moves <= best * 1.5 ? 3 : moves <= best * 2.3 ? 2 : 1;
      finish({ correct: k, total: k, secs: secs, wrong: [], stars: stars, score: tr('moves', { n: moves }), scoreLabel: tr('cardsLabel', { k: k, secs: secs }) });
    }
  }

  if (!ITEMS.length) { var e = el('div', 'err'); e.appendChild(el('h2', '', tr('empty'))); app.appendChild(e); return; }
  startScreen();
})();
