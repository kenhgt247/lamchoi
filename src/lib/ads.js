// Quảng cáo: Chủ sở hữu bật/tắt và dán mã quảng cáo trong trang Quản trị. Mặc định TẮT.
// Nguyên tắc: không popup, không bắt chờ, không chen vào game; khung quảng cáo có chỗ cố định (không làm nhảy trang),
// luôn ghi rõ "Quảng cáo". Mã quảng cáo KHÔNG chạy trên lamchoi.com: chạy trong khung riêng ở ads.lamchoi.app
// (tách khỏi tài khoản, phiên đăng nhập của người dùng).

export const AD_SLOTS = ['link', 'project', 'explore'];
const DEFAULTS = { enabled: false, hideLoggedIn: false, adsTxt: '', slots: { link: { on: false, code: '' }, project: { on: false, code: '' }, explore: { on: false, code: '' } } };
let CACHE = null; // { at, value }

export async function getAds(env, fresh = false) {
  if (!fresh && CACHE && Date.now() - CACHE.at < 60000) return CACHE.value;
  let value = structuredClone(DEFAULTS);
  try {
    const row = await env.DB.prepare("SELECT value FROM settings WHERE key = 'ads'").first();
    if (row) {
      const v = JSON.parse(row.value);
      value = { ...value, ...v, slots: { ...value.slots, ...(v.slots || {}) } };
    }
  } catch (e) {} // chưa có bảng settings → coi như tắt
  CACHE = { at: Date.now(), value };
  return value;
}

export async function saveAds(env, input) {
  const clean = {
    enabled: !!input.enabled,
    hideLoggedIn: !!input.hideLoggedIn,
    adsTxt: String(input.adsTxt || '').slice(0, 5000),
    slots: {},
  };
  for (const k of AD_SLOTS) {
    const s = (input.slots || {})[k] || {};
    clean.slots[k] = { on: !!s.on, code: String(s.code || '').slice(0, 20000) };
  }
  await env.DB.prepare("INSERT INTO settings (key, value, updated_at) VALUES ('ads', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
    .bind(JSON.stringify(clean), Date.now()).run();
  CACHE = { at: Date.now(), value: clean };
  return clean;
}

/** Vị trí nào đang hiện quảng cáo cho người xem này */
export function activeSlots(ads, user) {
  if (!ads.enabled || (ads.hideLoggedIn && user)) return {};
  const out = {};
  for (const k of AD_SLOTS) if (ads.slots[k]?.on && ads.slots[k].code.trim()) out[k] = true;
  return out;
}

/** Trang chứa mã quảng cáo, phục vụ ở ads.lamchoi.app/slot/<vị trí> (nhúng bằng khung vào lamchoi.com) */
export async function adSlotPage(env, request) {
  const name = new URL(request.url).pathname.match(/^\/slot\/([a-z]+)$/)?.[1];
  const ads = await getAds(env);
  const slot = name && AD_SLOTS.includes(name) && ads.enabled ? ads.slots[name] : null;
  const code = slot?.on ? slot.code : '';
  const html = `<!doctype html><html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><base target="_blank">
<style>html,body{margin:0;height:100%;background:transparent;overflow:hidden}body{display:flex;align-items:center;justify-content:center;font-family:system-ui,sans-serif}</style></head><body>${code}</body></html>`;
  const site = env.SITE_URL || 'https://lamchoi.com';
  return new Response(html, {
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'public, max-age=60',
      'x-robots-tag': 'noindex',
      'content-security-policy': `frame-ancestors ${site} ${site.replace('://', '://www.')}`,
    },
  });
}

export function adsTxt(ads) {
  return new Response(ads.adsTxt || '', { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=300' } });
}
