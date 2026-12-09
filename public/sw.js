// Làm Chơi — service worker cho bản cài như app (PWA)
// - Trang: luôn lấy mới từ mạng (nội dung thay đổi liên tục); mất mạng thì hiện trang "ngoại tuyến"
// - CSS/JS có ?v=, biểu tượng, ảnh bìa: lưu sẵn để mở app nhanh như app thật
// - Không bao giờ lưu API, đăng nhập, quản trị, tải mã nguồn
const VERSION = 'lc-v1';
const STATIC = VERSION + '-static';
const IMAGES = VERSION + '-img';
const PRECACHE = ['/offline.html', '/icons/icon-192.png', '/favicon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(STATIC).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

async function trim(name, max) {
  const c = await caches.open(name);
  const keys = await c.keys();
  for (let i = 0; i < keys.length - max; i++) await c.delete(keys[i]);
}

async function cacheFirst(req, name, max) {
  const c = await caches.open(name);
  const hit = await c.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') { c.put(req, res.clone()); trim(name, max); }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // fonts, dự án ở lamchoi.app…: để trình duyệt tự lo
  const p = url.pathname;
  if (/^\/(api|auth|admin|download)\b/.test(p) || p === '/sw.js') return;

  // Mở trang: mạng trước, mất mạng → trang ngoại tuyến
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.match('/offline.html')));
    return;
  }
  // File tĩnh có phiên bản (?v=) và biểu tượng: dùng bản đã lưu
  if (url.searchParams.has('v') || p.startsWith('/icons/') || p === '/md.js' || p === '/favicon.svg') {
    e.respondWith(cacheFirst(req, STATIC, 40));
    return;
  }
  // Ảnh bìa, ảnh chia sẻ, ảnh diễn đàn, ảnh game Tết
  if (/^\/(cover|og|media)\//.test(p) || p.startsWith('/seed/tet/') && p.endsWith('.webp')) {
    e.respondWith(cacheFirst(req, IMAGES, 150));
  }
});
