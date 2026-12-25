// Ghép hình vẽ + phần thiệp chúc dùng chung vào 3 game Tết (mỗi game là 1 file HTML duy nhất).
// Sửa trong seed-src/tet/ rồi chạy: node scripts/build-tet.mjs
import { readFile, writeFile } from 'node:fs/promises';
const SRC = new URL('../seed-src/tet/', import.meta.url), OUT = new URL('../public/seed/tet/', import.meta.url);
for (const g of ['hung-li-xi', 'goi-banh-chung', 'rut-que-dau-nam']) {
  let h = await readFile(new URL(g + '.html', SRC), 'utf8');
  for (const f of ['share.css', 'art.js', 'share.js']) { const t = (await readFile(new URL(f, SRC), 'utf8')).trim(); h = h.replace(`/*@${f}*/`, () => t); }
  if (/\/\*@/.test(h)) throw new Error('Thiếu phần ghép trong ' + g);
  await writeFile(new URL(g + '.html', OUT), h);
  console.log(g, (h.length / 1024).toFixed(1) + ' KB');
}
