// Hệ thống đa ngôn ngữ (i18n).
// - Tiếng Việt là mặc định:  lamchoi.vn/explore
// - Tiếng Anh có tiền tố /en: lamchoi.vn/en/explore
// Thêm ngôn ngữ mới: tạo file (vd ja.js), thêm vào LANGS bên dưới.
import vi from './vi.js';
import en from './en.js';

export const LANGS = { vi, en };
export const DEFAULT_LANG = 'vi';

/** Tách ngôn ngữ ra khỏi đường dẫn: "/en/explore" -> { lang: "en", path: "/explore" } */
export function splitLang(pathname) {
  const m = pathname.match(/^\/(en)(\/.*)?$/);
  if (m) return { lang: m[1], path: m[2] || '/' };
  return { lang: DEFAULT_LANG, path: pathname };
}

/** Tạo đường dẫn đúng ngôn ngữ: href('en', '/explore') -> "/en/explore" */
export function href(lang, path) {
  if (lang === DEFAULT_LANG) return path;
  return `/${lang}${path === '/' ? '' : path}`;
}

/** Tạo hàm t() cho một ngôn ngữ: t('home.titleA'), t('common.daysAgo', { n: 3 }) */
export function makeT(lang) {
  const dict = LANGS[lang] || LANGS[DEFAULT_LANG];
  const fallback = LANGS[DEFAULT_LANG];
  const get = (obj, key) => key.split('.').reduce((o, k) => (o == null ? o : o[k]), obj);
  return (key, vars) => {
    let v = get(dict, key);
    if (v == null) v = get(fallback, key);
    if (v == null) return key;
    if (typeof v === 'string' && vars) {
      v = v.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : ''));
    }
    return v;
  };
}
