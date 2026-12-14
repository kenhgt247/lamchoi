// Đọc danh sách câu hỏi thầy cô dán vào (dùng chung cho trang tạo game và trang chơi).
// Nhận 2 kiểu:
//  1) Mỗi dòng một câu:  Câu hỏi | Đáp án đúng | Sai 1 | Sai 2 | Sai 3
//     (dấu | hoặc phím Tab khi dán từ Excel / Google Sheets; chỉ ghi "Câu hỏi | Đáp án" cũng được)
//  2) Kiểu đề trắc nghiệm trong Word:
//     Câu 1: Thủ đô của Việt Nam là?
//     A. Hà Nội   B. Huế ...
//     Đáp án: A        (hoặc đánh dấu * trước đáp án đúng)
(function (root) {
  var MAX_Q = 100, MAX_Q_LEN = 300, MAX_A_LEN = 150, MAX_OPT = 6;
  var OPT = /^\s*\*?\s*([A-Fa-f])\s*[.)\]:]\s*(.+)$/;
  var KEY = /^\s*(?:đáp\s*án(?:\s*đúng)?|ĐA|đ\/a|answer|key|chọn)\s*[:：.\-]?\s*([A-Fa-f])\b\s*\.?\s*$/i;
  var WHY = /^\s*(?:giải\s*thích|lời\s*giải|gợi\s*ý|explain|explanation|hint)\s*[:：]\s*(.+)$/i;
  var QNUM = /^\s*(?:(?:câu|bài|question|q)\s*\d+\s*[:.)\-]?|\d+\s*[.)]|\d+\s*[:\-]\s)\s*/i;

  function clean(s) { return String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); }
  function markOk(s) {
    // "*Hà Nội", "Hà Nội *", "Hà Nội (đúng)", "Hà Nội ✓"
    var m = /^\*\s*(.+)$/.exec(s) || /^(.+?)\s*(?:\*|\(đúng\)|\(dung\)|\(correct\)|✓|✔)$/i.exec(s);
    return m ? { text: clean(m[1]), ok: true } : { text: clean(s), ok: false };
  }
  var TF = { 'đúng': 'Sai', 'sai': 'Đúng', 'true': 'False', 'false': 'True' };

  function lineFormat(lines, out) {
    lines.forEach(function (raw) {
      var line = raw.replace(QNUM, '');
      var parts = (raw.indexOf('\t') >= 0 ? line.split('\t') : line.split('|')).map(clean).filter(function (x, i) { return x || i === 0; });
      if (!parts[0]) return;
      if (parts.length < 2) { out.errors.push({ line: raw.n, kind: 'noAnswer', text: clean(raw) }); return; }
      var q = parts[0], a = parts[1], w = parts.slice(2).filter(Boolean);
      // "Câu hỏi | Sai | *Đúng | Sai": cho phép đánh dấu * ở bất kỳ ô nào
      var opts = parts.slice(1).filter(Boolean).map(markOk), starred = opts.filter(function (o) { return o.ok; });
      if (starred.length === 1) { a = starred[0].text; w = opts.filter(function (o) { return !o.ok; }).map(function (o) { return o.text; }); }
      else { a = markOk(a).text; }
      if (!w.length && TF[a.toLowerCase()]) w = [TF[a.toLowerCase()]];
      out.items.push({ q: q, a: a, w: w, line: raw.n });
    });
  }

  function blockFormat(lines, out) {
    var cur = null;
    function flush() {
      if (!cur) return;
      var item = { q: clean(cur.q.join(' ')), line: cur.n };
      if (!item.q) { cur = null; return; }
      var key = cur.key, opts = cur.opts;
      var starred = opts.filter(function (o) { return o.ok; });
      var right = null;
      if (key) right = opts.filter(function (o) { return o.letter === key; })[0];
      if (!right && starred.length === 1) right = starred[0];
      if (!opts.length) {
        // Câu tự luận ngắn: "Câu hỏi" rồi "Đáp án: ..." (không có A/B/C)
        if (cur.keyText) { item.a = cur.keyText; item.w = TF[item.a.toLowerCase()] ? [TF[item.a.toLowerCase()]] : []; }
        else { out.errors.push({ line: cur.n, kind: 'noOptions', text: item.q }); cur = null; return; }
      } else if (!right) { out.errors.push({ line: cur.n, kind: 'noKey', text: item.q }); cur = null; return; }
      else { item.a = right.text; item.w = opts.filter(function (o) { return o !== right; }).map(function (o) { return o.text; }); }
      if (cur.why) item.g = cur.why;
      out.items.push(item);
      cur = null;
    }
    lines.forEach(function (raw) {
      var s = raw.trim(), m;
      if (!s) return;
      if ((m = KEY.exec(s))) { if (cur) cur.key = m[1].toUpperCase(); return; }
      if ((m = /^\s*(?:đáp\s*án|ĐA|answer)\s*[:：]\s*(.+)$/i.exec(s)) && cur && !cur.opts.length) { cur.keyText = clean(m[1]); return; }
      if ((m = WHY.exec(s))) { if (cur) cur.why = clean(m[1]); return; }
      // Nhiều đáp án trên cùng một dòng: "A. Hà Nội   B. Huế   C. Vinh"
      var multi = s.match(/(?:^|\s)\*?\s*[A-F][.)]\s+/g);
      if (cur && multi && multi.length > 1 && /^\*?\s*[A-F][.)]/.test(s)) {
        var bits = s.split(/(?=(?:^|\s)\*?\s*[A-F][.)]\s+)/).map(function (x) { return x.trim(); }).filter(Boolean);
        bits.forEach(function (b) { var mm = OPT.exec(b); if (mm) { var o = markOk((/^\s*\*/.test(b) ? '*' : '') + mm[2]); o.letter = mm[1].toUpperCase(); cur.opts.push(o); } });
        return;
      }
      if (cur && (m = OPT.exec(s)) && (cur.opts.length || cur.q.length)) {
        var o = markOk((/^\s*\*/.test(s) ? '*' : '') + m[2]);
        o.letter = m[1].toUpperCase();
        cur.opts.push(o);
        return;
      }
      if (cur && !cur.opts.length && !QNUM.test(s) && cur.q.length < 4 && !cur.key) { cur.q.push(s); return; }
      flush();
      cur = { q: [s.replace(QNUM, '')], opts: [], n: raw.n };
    });
    flush();
  }

  function parse(text) {
    var out = { items: [], errors: [], format: 'line' };
    var lines = String(text || '').replace(/\r\n?/g, '\n').split('\n').map(function (s, i) { var x = new String(s); x.n = i + 1; return x; });
    var isBlock = lines.some(function (l) { return OPT.test(l) && !/[|\t]/.test(l); }) || lines.some(function (l) { return KEY.test(l) || /^\s*(?:đáp\s*án|ĐA|answer)\s*[:：]\s*\S/i.test(l) && !/[|\t]/.test(l); });
    var nonEmpty = lines.filter(function (l) { return l.trim(); });
    if (isBlock) { out.format = 'block'; blockFormat(nonEmpty, out); }
    else lineFormat(nonEmpty, out);
    // Cắt độ dài, bỏ đáp án trùng, kiểm tra số lượng
    var seen = {};
    out.items = out.items.filter(function (it) {
      it.q = it.q.slice(0, MAX_Q_LEN); it.a = it.a.slice(0, MAX_A_LEN);
      var low = it.a.toLowerCase(), uniq = {};
      it.w = it.w.map(function (x) { return x.slice(0, MAX_A_LEN); }).filter(function (x) { var k = x.toLowerCase(); if (!x || k === low || uniq[k]) return false; uniq[k] = 1; return true; }).slice(0, MAX_OPT - 1);
      if (it.g) it.g = it.g.slice(0, MAX_Q_LEN);
      if (!it.a) { out.errors.push({ line: it.line, kind: 'noAnswer', text: it.q }); return false; }
      var k = it.q.toLowerCase() + '' + low;
      if (seen[k]) { out.errors.push({ line: it.line, kind: 'dup', text: it.q }); return false; }
      seen[k] = 1;
      return true;
    });
    if (out.items.length > MAX_Q) { out.errors.push({ line: out.items[MAX_Q].line, kind: 'tooMany', text: '' }); out.items = out.items.slice(0, MAX_Q); }
    out.items.forEach(function (it) { delete it.line; });
    return out;
  }

  /** Viết lại danh sách câu hỏi thành chữ kiểu "mỗi dòng một câu" (để sửa lại sau này) */
  function toText(items) {
    return items.map(function (it) { return [it.q, it.a].concat(it.w || []).map(function (s) { return String(s).replace(/[|\n\t]/g, ' '); }).join(' | '); }).join('\n');
  }

  var api = { parse: parse, toText: toText, MAX_Q: MAX_Q };
  root.OBParse = api;
})(typeof window !== 'undefined' ? window : globalThis);
