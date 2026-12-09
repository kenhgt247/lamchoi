// Quét nhanh file dự án để phát hiện trang lừa đảo, giả mạo, cờ bạc.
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
];

const plain = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd');

/** @returns {{suspicious:boolean, score:number, reasons:string[]}} */
export function scanFiles(files) {
  const hits = new Set();
  const dec = new TextDecoder();
  for (const f of files) {
    if (!TEXT_EXT.test(f.path) || f.data.length > 3 * 1024 * 1024) continue;
    const text = plain(dec.decode(f.data));
    for (const r of RULES) if (!hits.has(r.id) && r.re.test(text)) hits.add(r.id);
  }
  const reasons = [...hits];
  const score = RULES.filter((r) => hits.has(r.id)).reduce((s, r) => s + r.score, 0);
  const pw = hits.has('password');
  const suspicious =
    hits.has('exfil') ||
    hits.has('gambling') ||
    (pw && (hits.has('bank') || hits.has('brand_login') || hits.has('crypto') || hits.has('card'))) ||
    score >= 6;
  return { suspicious, score, reasons };
}
