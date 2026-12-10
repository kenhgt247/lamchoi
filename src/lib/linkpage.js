import { getAds, activeSlots } from './ads.js';
// Trang trung gian cho dự án dạng "dán link": <địa chỉ>.lamchoi.app → giới thiệu + nút Mở dự án.
// KHÔNG tự chuyển thẳng sang trang ngoài: tránh bị lợi dụng làm "áo khoác" che link lừa đảo.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export async function linkPage(env, slug, siteUrl) {
  const p = await env.DB.prepare(
    `SELECT p.id, p.slug, p.name, p.tagline, p.url, p.cover_key, p.updated_at, p.hue1, p.hue2, p.glyph, u.name AS author, u.handle
     FROM projects p JOIN users u ON u.id = p.user_id WHERE p.slug = ? AND p.mode = 'link' AND p.status = 'live'`
  ).bind(slug).first();
  if (!p || !/^https?:\/\//i.test(p.url || '')) return null;
  let host = '';
  try { host = new URL(p.url).hostname.replace(/^www\./, ''); } catch { return null; }
  const site = siteUrl || 'https://lamchoi.com';
  // Quảng cáo (nếu Chủ sở hữu đã bật vị trí "Trang link ngắn"): nằm DƯỚI nút Mở dự án, không bắt chờ
  const ads = await getAds(env);
  const ad = activeSlots(ads, null).link ? ads.slots.link.code : '';
  const cover = p.cover_key
    ? `<img src="${site}/cover/${p.id}?v=${p.updated_at || 0}" alt="">`
    : `<div class="glyph" style="background:linear-gradient(135deg,hsl(${p.hue1 || 280} 70% 45%),hsl(${p.hue2 || 330} 75% 55%))">${esc(p.glyph || p.name.slice(0, 2).toUpperCase())}</div>`;
  const html = `<!doctype html>
<html lang="vi"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#0b0a14">
<title>${esc(p.name)} · Làm Chơi</title>
<meta property="og:title" content="${esc(p.name)}">
<meta property="og:description" content="${esc(p.tagline || 'Dự án trên Làm Chơi')}">
<meta property="og:image" content="${site}/og/${p.id}.png">
<link rel="icon" href="${site}/favicon.svg">
<style>
  *{box-sizing:border-box}
  body{margin:0;min-height:100vh;min-height:100dvh;display:grid;place-items:center;padding:20px;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#f4f2ff;
    background:radial-gradient(60% 40% at 20% 0%,rgba(124,58,237,.35),transparent),radial-gradient(50% 40% at 90% 100%,rgba(219,39,119,.25),transparent),#0b0a14}
  .card{width:min(440px,100%);border-radius:22px;overflow:hidden;background:rgba(23,20,38,.92);border:1px solid rgba(255,255,255,.12);box-shadow:0 30px 70px -20px rgba(0,0,0,.8)}
  .media{aspect-ratio:16/10;background:#1a1530}
  .media img,.glyph{width:100%;height:100%;object-fit:cover;display:grid;place-items:center;font-size:64px;font-weight:900;color:#fff}
  .body{padding:20px 22px 22px}
  h1{margin:0 0 6px;font-size:22px;line-height:1.25}
  .tag{margin:0 0 10px;color:#a39fbd;line-height:1.45}
  .by{font-size:14px;color:#a39fbd}.by b{color:#f4f2ff}
  .dest{margin:16px 0;padding:12px 14px;border-radius:14px;background:rgba(251,191,36,.08);border:1px solid rgba(251,191,36,.3);font-size:14px;line-height:1.5}
  .dest b{color:#fbbf24;word-break:break-all}
  .dest .host{display:block;font-size:16px;margin:2px 0 6px}
  .btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;padding:14px;border-radius:14px;font-weight:800;font-size:16px;color:#fff;text-decoration:none;
    background:linear-gradient(100deg,#7c3aed,#db2777 55%,#f59e0b 120%);box-shadow:0 12px 30px -10px #db2777}
  .sub{display:block;text-align:center;margin-top:12px;color:#a39fbd;font-size:14px}
  .brand{display:flex;align-items:center;justify-content:center;gap:8px;margin-top:18px;color:#a39fbd;font-size:13px;text-decoration:none}
  .brand img{width:20px;height:20px;border-radius:6px}
  .adwrap{margin:16px 0 4px;padding:10px;border-radius:14px;background:rgba(255,255,255,.03);border:1px dashed rgba(255,255,255,.14);text-align:center}
  .adlabel{display:block;font-size:10.5px;letter-spacing:.08em;text-transform:uppercase;color:#6b6787;margin-bottom:6px;text-align:left}
  .adslot{min-height:100px;display:flex;align-items:center;justify-content:center;overflow:hidden}
</style></head>
<body><main class="card">
  <div class="media">${cover}</div>
  <div class="body">
    <h1>${esc(p.name)}</h1>
    ${p.tagline ? `<p class="tag">${esc(p.tagline)}</p>` : ''}
    <div class="by">bởi <b>${esc(p.author)}</b> · @${esc(p.handle)}</div>
    <div class="dest">🔗 Bạn sắp mở trang:<b class="host">${esc(host)}</b>Dự án này do người dùng đăng và chạy ngoài Làm Chơi. Đừng nhập mật khẩu hay mã OTP nếu trang yêu cầu bất thường.</div>
    <a class="btn" href="${esc(p.url)}" rel="noopener noreferrer nofollow ugc">Mở dự án ↗</a>
    ${ad ? `<div class="adwrap"><span class="adlabel">Quảng cáo</span><div class="adslot">${ad}</div></div>` : ''}
    <a class="sub" href="${site}/p/${esc(p.slug)}">Xem giới thiệu, bình luận trên Làm Chơi</a>
    <a class="sub" href="${site}/p/${esc(p.slug)}#report" style="font-size:12.5px;margin-top:6px">Báo cáo vi phạm</a>
  </div>
</main>
<a class="brand" href="${site}" style="position:fixed;left:0;right:0;bottom:max(12px,env(safe-area-inset-bottom))"><img src="${site}/icons/icon-192.png" alt="">Làm Chơi · Đưa sản phẩm AI lên Internet</a>
</body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=60', 'x-robots-tag': 'noindex', 'referrer-policy': 'no-referrer' } });
}
