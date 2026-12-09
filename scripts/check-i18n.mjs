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
