// Quét nhanh file dự án để phát hiện trang lừa đảo, giả mạo, cờ bạc, vũ khí, nội dung người lớn.
// Không chặn hẳn: dự án đáng ngờ chuyển sang "chờ duyệt" để quản trị viên xem.

const TEXT_EXT = /\.(html?|m?js)$/i;

const RULES = [
  { id: 'password', re: /type\s*=\s*["']?password/, score: 3 },
  { id: 'card', re: /\bcvv\b|\bcvc\b|card.?number|so the|ngay het han the/, score: 3 },
  { id: 'otp', re: /\botp\b|ma xac (thuc|nhan)/, score: 2 },
  { id: 'bank', re: /vietcombank|techcombank|\bbidv\b|agribank|vietinbank|mb ?bank|vpbank|\bacb\b|tpbank|sacombank|\bmomo\b|zalopay|vnpay|shopeepay|paypal|internet banking/, score: 3 },
  { id: 'brand_login', re: /facebook\.com\/login|dang nhap facebook|log ?in (to|with) facebook|google account|apple id|dang nhap gmail|instagram login|dang nhap zalo/, score: 2 },
  { id: 'crypto', re: /seed phrase|recovery phrase|private key|metamask|trust wallet|cum tu khoi phuc/, score: 3 },
  { id: 'exfil', re: /api\.telegram\.org\/bot|discord(app)?\.com\/api\/webhooks/, score: 5 },
  { id: 'gambling', re: /tai xiu|no hu|casino|ca cuoc|lo de|danh de|game bai doi thuong/, score: 3 },
  // Vũ khí thật: chỉ bắt mua bán / chế tạo. Quét trên chữ CÒN DẤU để phân biệt "bán súng" với "bắn súng" (game bắn súng vẫn bình thường)
  { id: 'weapon', raw: true, score: 9, re: /(mua|bán|order|ship|cung cấp|thanh lý|nhận đặt)\s+(súng|đạn thật|đạn quân dụng|vũ khí|lựu đạn|kíp nổ|thuốc nổ)|súng (quân dụng|tự chế)|(chế tạo|cách làm|tự chế|hướng dẫn (làm|chế tạo)) (súng|bom|mìn|thuốc nổ|lựu đạn|kíp nổ)|\b(buy|sell|selling) (guns?|ammo|firearms?|explosives?)\b|\bhow to (make|build) (a )?(bomb|gun|explosive)/ },
  { id: 'weapon', score: 9, re: /\b(mua|order|thanh ly) (sung|vu khi|luu dan|kip no|thuoc no)\b|sung (quan dung|tu che)|(che tao|huong dan che tao) (sung|bom|thuoc no|luu dan|kip no)|cach lam (thuoc no|luu dan|kip no)/ },
  // Nội dung người lớn
  { id: 'adult', score: 9, re: /\bporn|hentai|onlyfans|khieu dam|phim (nguoi lon|sex|cap 3|heo)\b|(clip|video|chat) (sex|nong|nude|khoa than)\b|\bnude\b|\bnsfw\b|gai goi|ban dam|mai dam|\bjav\b|sex ?(chat|cam|toy)/ },
];

const plain = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd');

/**
 * Quét file + chữ người dùng nhập (tên, mô tả, link) — dự án chỉ là link ngoài cũng được quét phần chữ.
 * @returns {{suspicious:boolean, score:number, reasons:string[]}}
 */
export function scanFiles(files, extraText = '') {
  const hits = new Set();
  const dec = new TextDecoder();
  const texts = [];
  for (const f of files) {
    if (!TEXT_EXT.test(f.path) || f.data.length > 3 * 1024 * 1024) continue;
    texts.push(dec.decode(f.data));
  }
  if (extraText) texts.push(extraText);
  for (const raw of texts) {
    const lower = raw.normalize('NFC').toLowerCase();
    const text = plain(raw);
    for (const r of RULES) if (!hits.has(r.id) && r.re.test(r.raw ? lower : text)) hits.add(r.id);
  }
  const reasons = [...hits];
  const score = [...new Map(RULES.map((r) => [r.id, r.score]))].filter(([id]) => hits.has(id)).reduce((s, [, v]) => s + v, 0);
  const pw = hits.has('password');
  const suspicious =
    hits.has('exfil') ||
    hits.has('gambling') ||
    hits.has('weapon') ||
    hits.has('adult') ||
    (pw && (hits.has('bank') || hits.has('brand_login') || hits.has('crypto') || hits.has('card'))) ||
    score >= 6;
  return { suspicious, score, reasons };
}

/** Chỉ quét chữ (tên, mô tả, link) */
export const scanText = (text) => scanFiles([], text);
