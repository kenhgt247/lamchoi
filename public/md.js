// BẢN SAO của src/lib/markdown.js để xem trước trong trình duyệt. Sửa file gốc rồi chạy: node scripts/check-i18n.mjs (tự kiểm tra 2 file giống nhau).
// Markdown gọn và an toàn cho diễn đàn (không cho chèn HTML).
// Hỗ trợ: ```khung code```, `code`, **đậm**, *nghiêng*, [link](https://…), ![ảnh](https://…),
// # tiêu đề, - danh sách, 1. danh sách số, > trích dẫn, đoạn văn.

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const okUrl = (u) => /^(https?:\/\/|\/media\/|\/p\/|\/u\/|\/forum\/|\/guide)/i.test(u);

function inline(s, keep) {
  // s đã được escape
  s = s.replace(/`([^`\n]+)`/g, (_, c) => keep(`<code>${c}</code>`));
  s = s.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, u) => (okUrl(u.replace(/&amp;/g, '&')) ? keep(`<img src="${u}" alt="${alt}" loading="lazy">`) : m));
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, txt, u) =>
    okUrl(u.replace(/&amp;/g, '&')) ? keep(`<a href="${u}"${u.startsWith('http') ? ' target="_blank" rel="nofollow ugc noopener"' : ''}>${txt}</a>`) : m
  );
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (_, pre, u) => pre + keep(`<a href="${u}" target="_blank" rel="nofollow ugc noopener">${u}</a>`));
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>');
  s = s.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\*)/g, '$1<i>$2</i>');
  s = s.replace(/(^|\s)_([^_\n]+)_(?=\s|$|[.,!?])/g, '$1<i>$2</i>');
  return s;
}

export function renderMarkdown(src, { copyLabel = 'Copy' } = {}) {
  const slots = [];
  const keep = (html) => `\u0000${slots.push(html) - 1}\u0000`;
  let text = String(src || '').replace(/\r\n?/g, '\n');
  text = text.replace(/```([\w+-]*)\n?([\s\S]*?)```/g, (_, lang, code) =>
    `\n${keep(`<div class="code"><button type="button" class="code-copy">${esc(copyLabel)}</button>${lang ? `<span class="code-lang">${esc(lang)}</span>` : ''}<pre><code>${esc(code.replace(/\n$/, ''))}</code></pre></div>`)}\n`
  );
  const lines = esc(text).split('\n');
  const out = [];
  let para = [];
  let list = null;
  const flushPara = () => { if (para.length) { out.push(`<p>${inline(para.join('<br>'), keep)}</p>`); para = []; } };
  const flushList = () => { if (list) { out.push(`<${list.tag}>${list.items.map((x) => `<li>${inline(x, keep)}</li>`).join('')}</${list.tag}>`); list = null; } };
  for (const raw of lines) {
    const line = raw.trimEnd();
    let m;
    if (/^\u0000\d+\u0000$/.test(line.trim())) { flushPara(); flushList(); out.push(line.trim()); continue; }
    if (!line.trim()) { flushPara(); flushList(); continue; }
    if ((m = line.match(/^(#{1,3})\s+(.+)/))) { flushPara(); flushList(); const lv = m[1].length + 1; out.push(`<h${lv}>${inline(m[2], keep)}</h${lv}>`); continue; }
    if ((m = line.match(/^&gt;\s?(.*)/))) { flushPara(); flushList(); out.push(`<blockquote>${inline(m[1], keep)}</blockquote>`); continue; }
    if ((m = line.match(/^\s*[-*]\s+(.+)/))) { flushPara(); if (!list || list.tag !== 'ul') { flushList(); list = { tag: 'ul', items: [] }; } list.items.push(m[1]); continue; }
    if ((m = line.match(/^\s*\d+[.)]\s+(.+)/))) { flushPara(); if (!list || list.tag !== 'ol') { flushList(); list = { tag: 'ol', items: [] }; } list.items.push(m[1]); continue; }
    flushList();
    para.push(line);
  }
  flushPara();
  flushList();
  return out.join('\n').replace(/\u0000(\d+)\u0000/g, (_, i) => slots[+i]);
}

/** Văn bản thuần để làm mô tả (SEO, xem trước) */
export function plainText(src, max = 200) {
  return String(src || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#*_>`-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}
