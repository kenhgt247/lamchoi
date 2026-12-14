// Trang tạo game ôn bài (/on-bai) và nút tải kết quả (/lop/<mã>/ket-qua)
(function () {
  'use strict';
  var $ = function (s) { return document.querySelector(s); };
  var M = window.OBM || {}, S = M.s || {};
  function tr(k, v) { var s = S[k] == null ? k : String(S[k]); if (v) s = s.replace(/\{(\w+)\}/g, function (_, x) { return v[x] != null ? v[x] : ''; }); return s; }
  var toastTimer;
  function toast(msg) {
    var t = $('#toast'); if (!t) return alert(msg);
    t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }
  function copy(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); } catch (e) {} ta.remove();
    return Promise.resolve();
  }
  function post(url, body) {
    return fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body), credentials: 'same-origin' })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'http_' + r.status }; }); });
  }

  /* ---------- Trang kết quả: tải file CSV mở bằng Excel ---------- */
  var csvBtn = $('#ob-csv');
  if (csvBtn && window.OBCSV) {
    csvBtn.onclick = function () {
      var text = window.OBCSV.map(function (r) { return r.map(function (c) { return '"' + String(c).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n');
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' }));
      a.download = 'ket-qua-' + csvBtn.dataset.name + '.csv';
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    };
  }

  var form = $('#ob-form');
  if (!form) return;
  var P = window.OBParse;
  var src = $('#ob-src'), title = $('#ob-title'), status = $('#ob-status'), errs = $('#ob-errors');
  var listWrap = $('#ob-list-wrap'), list = $('#ob-list'), listSum = $('#ob-list-sum');
  var DRAFT = 'lc-ob-draft';
  var editing = M.edit && M.edit.code;
  var result = { items: [], errors: [] };

  function style() { var r = form.querySelector('input[name=style]:checked'); return r ? r.value : 'quiz'; }
  function setStyle(v) { var r = form.querySelector('input[name=style][value="' + v + '"]'); if (r) r.checked = true; }

  // Sửa bộ cũ chưa có chữ gốc: dựng lại chữ từ danh sách câu hỏi
  if (editing && !M.hasEditSrc && M.editItems) src.value = P.toText(M.editItems);
  // Bản nháp (khi chưa đăng nhập rồi quay lại sau khi đăng nhập)
  if (!editing) {
    try {
      var d = JSON.parse(localStorage.getItem(DRAFT) || 'null');
      if (d && (d.src || d.title)) { src.value = d.src || ''; title.value = d.title || ''; if (d.style) setStyle(d.style); }
    } catch (e) {}
  }
  function saveDraft() {
    if (editing) return;
    try { localStorage.setItem(DRAFT, JSON.stringify({ title: title.value, src: src.value, style: style() })); } catch (e) {}
  }

  function render() {
    result = P.parse(src.value);
    var n = result.items.length;
    status.className = 'ob-status ' + (n >= 2 ? 'ok' : src.value.trim() ? 'warn' : '');
    status.textContent = !src.value.trim() ? tr('statusEmpty') : n >= 2 ? tr('statusOk', { n: n }) : n === 1 ? tr('statusOne') : tr('statusNone');
    var notes = [];
    var noWrong = result.items.filter(function (it) { return !it.w.length; }).length;
    if (n >= 2 && noWrong) {
      var answers = {}; result.items.forEach(function (it) { answers[it.a.toLowerCase()] = 1; });
      notes.push(Object.keys(answers).length >= 4 ? tr('autoWrong', { n: noWrong }) : tr('autoWrongFew'));
    }
    errs.replaceChildren();
    result.errors.slice(0, 8).forEach(function (e) {
      var li = document.createElement('li');
      li.textContent = tr('err_' + e.kind, { line: e.line }) + (e.text ? ' · ' + e.text.slice(0, 70) : '');
      errs.appendChild(li);
    });
    if (result.errors.length > 8) { var more = document.createElement('li'); more.textContent = tr('moreErrors', { n: result.errors.length - 8 }); errs.appendChild(more); }
    notes.forEach(function (t) { var li = document.createElement('li'); li.className = 'note'; li.textContent = t; errs.appendChild(li); });
    errs.hidden = !errs.children.length;
    listWrap.hidden = !n;
    listSum.textContent = tr('listTitle', { n: n });
    list.replaceChildren();
    result.items.forEach(function (it) {
      var li = document.createElement('li'), q = document.createElement('b'); q.textContent = it.q; li.appendChild(q);
      var a = document.createElement('span'); a.className = 'ok'; a.textContent = '✓ ' + it.a; li.appendChild(a);
      if (it.w.length) { var w = document.createElement('span'); w.className = 'muted'; w.textContent = ' · ✗ ' + it.w.join(' · '); li.appendChild(w); }
      list.appendChild(li);
    });
  }
  var timer;
  src.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(function () { render(); saveDraft(); }, 180); });
  title.addEventListener('input', saveDraft);
  form.addEventListener('change', saveDraft);

  $('#ob-example').onclick = function () {
    if (src.value.trim() && !confirm(tr('replaceConfirm'))) return;
    src.value = tr('exampleText'); if (!title.value.trim()) title.value = tr('exampleTitle');
    render(); saveDraft(); src.focus();
  };
  $('#ob-clear').onclick = function () { if (!src.value.trim() || confirm(tr('clearConfirm'))) { src.value = ''; render(); saveDraft(); src.focus(); } };
  var pasteBtn = $('#ob-paste');
  if (!(navigator.clipboard && navigator.clipboard.readText)) pasteBtn.hidden = true;
  pasteBtn.onclick = function () {
    navigator.clipboard.readText().then(function (txt) {
      if (!txt.trim()) return toast(tr('clipEmpty'));
      src.value = src.value.trim() ? src.value.replace(/\s*$/, '\n') + txt : txt; render(); saveDraft();
    }).catch(function () { toast(tr('clipDenied')); src.focus(); });
  };

  function ready() {
    if (result.items.length < 2) { toast(tr('needTwo')); src.focus(); return false; }
    return true;
  }

  /* ---------- Chơi thử ---------- */
  var modal = $('#ob-modal'), frame = $('#ob-frame');
  $('#ob-try').onclick = function () {
    render(); if (!ready()) return;
    try { localStorage.setItem('lc-ob-preview', JSON.stringify({ title: title.value.trim() || tr('untitled'), style: style(), items: result.items })); } catch (e) {}
    frame.src = M.previewUrl + '?t=' + Date.now();
    if (modal.showModal) modal.showModal(); else window.open(M.previewUrl, '_blank');
  };
  $('#ob-modal-close').onclick = function () { modal.close(); frame.src = 'about:blank'; };
  modal.addEventListener('close', function () { frame.src = 'about:blank'; });

  /* ---------- Lưu và nhận mã lớp ---------- */
  var saving = false;
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    render(); if (!ready() || saving) return;
    if (!M.loggedIn) { saveDraft(); location.href = M.login; return; }
    saving = true; var btn = $('#ob-save'); btn.disabled = true;
    post('/api/on-bai/save', { code: editing || undefined, title: title.value.trim(), style: style(), src: src.value, items: result.items })
      .then(function (d) {
        if (!d.ok) { toast(tr('err_' + d.error) !== 'err_' + d.error ? tr('err_' + d.error) : tr('saveFail')); if (d.error === 'login') location.href = M.login; return; }
        try { localStorage.removeItem(DRAFT); } catch (e) {}
        showDone(d.code);
      })
      .catch(function () { toast(tr('saveFail')); })
      .then(function () { saving = false; btn.disabled = false; });
  });

  var doneCode = '';
  function link(code) { return location.origin + M.playUrl + code; }
  function showDone(code) {
    doneCode = code;
    $('#ob-code').textContent = code;
    $('#ob-link').textContent = link(code).replace(/^https?:\/\//, '');
    $('#ob-open').href = M.playUrl + code;
    $('#ob-results').href = M.resultsUrl + code + '/ket-qua';
    form.hidden = true; $('#ob-done').hidden = false;
    $('#ob-done').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  $('#ob-copy').onclick = function () { copy(link(doneCode)).then(function () { toast(tr('copied')); }); };
  $('#ob-share').onclick = function () {
    var text = tr('shareText', { title: title.value.trim() || tr('untitled'), code: doneCode, join: M.joinUrl.replace(/^https?:\/\//, '') });
    if (navigator.share) navigator.share({ title: title.value.trim(), text: text, url: link(doneCode) }).catch(function () {});
    else copy(text + '\n' + link(doneCode)).then(function () { toast(tr('copiedMsg')); });
  };
  $('#ob-again').onclick = function () {
    if (editing) { location.href = location.pathname; return; }
    src.value = ''; title.value = ''; render(); saveDraft();
    form.hidden = false; $('#ob-done').hidden = true; window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  /* ---------- Xoá bộ câu hỏi ---------- */
  document.querySelectorAll('[data-del]').forEach(function (b) {
    b.onclick = function () {
      if (!confirm(tr('delConfirm'))) return;
      post('/api/on-bai/delete', { code: b.dataset.del }).then(function (d) {
        if (!d.ok) return toast(tr('saveFail'));
        var li = b.closest('li'); if (li) li.remove(); toast(tr('deleted'));
      });
    };
  });

  render();
})();
