// Địa chỉ dự án (<địa chỉ>.lamchoi.app): gợi ý ngắn, kiểm tra hợp lệ / trùng / bị cấm, chuyển hướng link cũ
import { slugify } from './util.js';
import { scanText } from './scan.js';

// Tên dành riêng cho hệ thống
const RESERVED = new Set(['www', 'api', 'admin', 'app', 'mail', 'static', 'cdn', 'assets', 'lamchoi', 'lam-choi', 'blog', 'help', 'status', 'docs', 'dev', 'test',
  'auth', 'login', 'logout', 'signin', 'signup', 'register', 'account', 'support', 'root', 'system', 'secure', 'security', 'verify', 'official', 'ftp', 'smtp', 'ns1', 'ns2', 'ads', 'ad', 'quang-cao']);
// Thương hiệu hay bị giả mạo để lừa đảo: cấm nếu địa chỉ CHỨA các tên này
const BRANDS = ['vietcombank', 'techcombank', 'agribank', 'vietinbank', 'sacombank', 'mbbank', 'vpbank', 'tpbank', 'shinhan', 'hdbank', 'ocb', 'bidv',
  'momo', 'zalopay', 'vnpay', 'shopeepay', 'viettelpay', 'paypal', 'visa', 'mastercard', 'binance', 'metamask',
  'facebook', 'messenger', 'instagram', 'zalo', 'google', 'gmail', 'youtube', 'apple', 'icloud', 'microsoft', 'outlook', 'tiktok',
  'shopee', 'lazada', 'tiki', 'grab', 'netflix', 'garena', 'vng', 'teamobi', 'viettel', 'vinaphone', 'mobifone', 'evn', 'chinhphu', 'dichvucong', 'bocongan', 'congan'];
// Thương hiệu ngắn: chỉ cấm khi đứng thành một từ riêng (tránh chặn nhầm chữ khác)
const BRANDS_WORD = new Set(['acb', 'fb', 'mb', 'vib', 'scb', 'shb', 'ig', 'gov']);

export const SLUG_RE = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/;

/** Gợi ý địa chỉ ngắn từ tên dự án: cắt ở ranh giới từ, tối đa ~20 ký tự */
export function shortSlug(name, max = 20) {
  const words = slugify(name, 80).split('-').filter(Boolean);
  let out = '';
  for (const w of words) {
    const next = out ? out + '-' + w : w;
    if (next.length > max) break;
    out = next;
  }
  if (!out) out = (words[0] || '').slice(0, max);
  if (out.length < 3) out = (out + '-app').replace(/^-/, '');
  return out;
}

/** Lỗi định dạng / bị cấm (không cần cơ sở dữ liệu) */
export function slugProblem(slug) {
  if (!SLUG_RE.test(slug) || slug.includes('--')) return 'slug_format';
  if (RESERVED.has(slug)) return 'slug_reserved';
  const parts = slug.split('-');
  if (BRANDS.some((b) => slug.includes(b)) || parts.some((w) => BRANDS_WORD.has(w))) return 'slug_brand';
  if (scanText(slug.replace(/-/g, ' ')).suspicious) return 'slug_bad';
  return null;
}

/** Địa chỉ đã có dự án khác dùng (kể cả địa chỉ cũ đang chuyển hướng)? */
export async function slugTaken(env, slug, projectId = null) {
  const p = await env.DB.prepare('SELECT id FROM projects WHERE slug = ? OR files_slug = ?').bind(slug, slug).first();
  if (p && p.id !== projectId) return true;
  const r = await env.DB.prepare('SELECT project_id FROM slug_redirects WHERE old_slug = ?').bind(slug).first();
  return !!(r && r.project_id !== projectId);
}

/** Kiểm tra đầy đủ: trả về mã lỗi hoặc null nếu dùng được */
export async function checkSlug(env, slug, projectId = null) {
  return slugProblem(slug) || ((await slugTaken(env, slug, projectId)) ? 'slug_taken' : null);
}

/** Tìm địa chỉ còn trống gần giống (để gợi ý / tạo tự động) */
export async function freeSlug(env, base) {
  let b = base;
  if (slugProblem(b)) b = (shortSlug(b.replace(/-/g, ' '), 16) + '-app').replace(/^-/, '');
  if (slugProblem(b)) b = 'du-an';
  if (!(await slugTaken(env, b))) return b;
  for (let i = 2; i < 200; i++) {
    const s = `${b.slice(0, 26)}-${i}`;
    if (!(await slugTaken(env, s))) return s;
  }
  return `${b.slice(0, 20)}-${Date.now().toString(36).slice(-6)}`;
}

/** Địa chỉ cũ → địa chỉ hiện tại của dự án (nếu có) */
export async function redirectTarget(env, slug) {
  const r = await env.DB.prepare('SELECT p.slug FROM slug_redirects r JOIN projects p ON p.id = r.project_id WHERE r.old_slug = ?').bind(slug).first();
  return r ? r.slug : null;
}

/** Thư mục chứa file của dự án (không đổi khi đổi địa chỉ) */
export const storeSlug = (p) => p.files_slug || p.slug;
