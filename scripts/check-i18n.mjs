// Kiểm tra vi.js và en.js có đủ các khoá giống nhau không: `node scripts/check-i18n.mjs`
import vi from '../src/i18n/vi.js';
import en from '../src/i18n/en.js';

const keys = (o, p = '') =>
  Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' && !Array.isArray(v) ? keys(v, p + k + '.') : [p + k]));
const a = new Set(keys(vi));
const b = new Set(keys(en));
const missingEn = [...a].filter((k) => !b.has(k));
const missingVi = [...b].filter((k) => !a.has(k));
if (missingEn.length) console.log('Thiếu trong en.js:', missingEn);
if (missingVi.length) console.log('Thiếu trong vi.js:', missingVi);
if (missingEn.length || missingVi.length) process.exit(1);
console.log(`OK: ${a.size} khoá, đủ cả tiếng Việt và tiếng Anh.`);

// Kiểm tra bản sao markdown cho trình duyệt có giống file gốc không
import { readFileSync } from 'node:fs';
const a1 = readFileSync(new URL('../src/lib/markdown.js', import.meta.url), 'utf8');
const b1 = readFileSync(new URL('../public/md.js', import.meta.url), 'utf8').split('\n').slice(1).join('\n');
if (a1 !== b1) { console.log('public/md.js khác src/lib/markdown.js — hãy chép lại.'); process.exit(1); }
console.log('OK: public/md.js khớp src/lib/markdown.js');
