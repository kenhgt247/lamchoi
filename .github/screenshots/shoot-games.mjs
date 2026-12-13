// Chụp ảnh 20 game (điện thoại + máy tính) và ảnh bìa 1200x750 để kiểm tra trước khi đăng
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, readdirSync, readFileSync } from 'node:fs';

const BASE = 'http://localhost:8099';
const SRC = process.argv[2], OUT = process.argv[3];
mkdirSync(OUT, { recursive: true }); mkdirSync(OUT + '/cover', { recursive: true });
const games = readdirSync(SRC).filter((f) => f.endsWith('.html')).map((f) => f.replace('.html', ''));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const report = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const META = JSON.parse(readFileSync(process.argv[4], 'utf8'));
async function makeCover(slug, info) {
  const m = META[slug] || {};
  const img = readFileSync(`${OUT}/${slug}-mobile-2-dang-choi.png`).toString('base64');
  const c = await browser.newContext({ viewport: { width: 1200, height: 750 } });
  const p = await c.newPage();
  const esc = (x) => String(x || '').replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[ch]);
  await p.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>
  *{box-sizing:border-box;margin:0}body{width:1200px;height:750px;overflow:hidden;font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif;color:#fff;
  background:radial-gradient(circle at 20% 15%,rgba(255,255,255,.28),transparent 45%),linear-gradient(135deg,${info.bg1 || '#6366f1'},${info.bg2 || '#312e81'});display:flex;align-items:center;padding:0 70px;gap:50px}
  .l{flex:1}.tag{display:inline-block;background:rgba(255,255,255,.92);color:#333;font-weight:800;font-size:24px;padding:10px 22px;border-radius:999px;box-shadow:0 6px 0 rgba(0,0,0,.15)}
  .e{font-size:120px;line-height:1;margin:34px 0 14px;filter:drop-shadow(0 8px 6px rgba(0,0,0,.25))}
  h1{font-size:72px;line-height:1.05;font-weight:900;text-shadow:0 6px 0 rgba(0,0,0,.18);letter-spacing:-1px}
  p{font-size:28px;line-height:1.35;margin-top:20px;font-weight:600;opacity:.95;max-width:560px;text-shadow:0 2px 6px rgba(0,0,0,.25)}
  .ph{width:330px;height:690px;border-radius:44px;background:#111;padding:12px;box-shadow:0 30px 60px rgba(0,0,0,.4),0 0 0 3px rgba(255,255,255,.25);transform:rotate(3deg);margin-top:40px}
  .ph img{width:100%;height:100%;object-fit:cover;object-position:top;border-radius:34px;display:block}
  </style></head><body><div class="l"><span class="tag">${esc(m.tag)}</span><div class="e">${esc(m.emoji)}</div><h1>${esc(m.name)}</h1><p>${esc(m.tagline)}</p></div>
  <div class="ph"><img src="data:image/png;base64,${img}"></div></body></html>`, { waitUntil: 'load' });
  await sleep(300);
  await p.screenshot({ path: `${OUT}/cover/${slug}.png` });
  await c.close();
}

async function act(p, slug) {
  // Toạ độ trong canvas 400x600 của game → toạ độ màn hình
  const cb = await p.evaluate(() => { const c = document.querySelector('canvas'); if (!c) return null; const r = c.getBoundingClientRect(); const W = 400, H = 600, s = Math.min(r.width / W, r.height / H); return { x: r.x + (r.width - W * s) / 2, y: r.y + (r.height - H * s) / 2, s }; });
  if (!cb) return;
  const at = (x, y) => [cb.x + x * cb.s, cb.y + y * cb.s];
  const tap = async (x, y) => { const [a, b] = at(x, y); await p.mouse.click(a, b); };
  const swipe = async (x0, y0, x1, y1) => { const [a, b] = at(x0, y0); const [c, d] = at(x1, y1); await p.mouse.move(a, b); await p.mouse.down(); for (let i = 1; i <= 10; i++) { await p.mouse.move(a + (c - a) * i / 10, b + (d - b) * i / 10); await sleep(16); } await p.mouse.up(); };
  const plans = {
    'sut-penalty': async () => { await swipe(200, 520, 150, 300); await sleep(450); },
    'da-phat-hang-rao': async () => { await sleep(600); await swipe(200, 520, 140, 280); await sleep(500); },
    'nem-bong-ro': async () => { await sleep(600); await swipe(200, 520, 200, 250); await sleep(500); },
    'ban-cung': async () => { await sleep(600); const [a, b] = at(200, 450); await p.mouse.move(a, b); await p.mouse.down(); for (let i = 1; i <= 10; i++) { await p.mouse.move(a, b + i * 10 * cb.s); await sleep(30); } await sleep(400); },
    'keo-co': async () => { for (let i = 0; i < 14; i++) { await tap(200, 470); await sleep(90); } },
    'dua-thuyen-rong': async () => { await sleep(3500); for (let i = 0; i < 8; i++) { await tap(i % 2 ? 300 : 100, 500); await sleep(350); } },
    'di-ca-kheo': async () => { await sleep(500); },
    'xe-dap-duong-lang': async () => { const [a, b] = at(100, 520); await p.mouse.move(a, b); await p.mouse.down(); await sleep(1800); await p.mouse.up(); },
  };
  if (plans[slug]) return plans[slug]();
  // Mặc định: chơi vài giây với chạm và kéo ở giữa màn
  await sleep(900);
  for (let i = 0; i < 4; i++) { await tap(140 + i * 40, 380 - i * 30); await sleep(250); }
  await swipe(120, 420, 280, 420); await sleep(600);
}

for (const slug of games) {
  const errs = [];
  let info = {};
  for (const kind of ['mobile', 'desktop']) {
    const o = kind === 'mobile'
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
      : kind === 'desktop' ? { viewport: { width: 1366, height: 860 } } : { viewport: { width: 1200, height: 750 } };
    const c = await browser.newContext({ ...o, locale: 'vi-VN' });
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(`${kind}: ${e.message}`));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(`${kind} console: ${m.text()}`); });
    await p.goto(`${BASE}/${slug}.html`, { waitUntil: 'load' });
    await sleep(700);
    await p.screenshot({ path: `${OUT}/${slug}-${kind}-1-bat-dau.png` });
    const go = await p.$('#ov-go');
    if (go) await go.click(); else errs.push(`${kind}: không thấy nút bắt đầu`);
    await sleep(400);
    await act(p, slug).catch((e) => errs.push(`${kind} act: ${e.message}`));
    await p.screenshot({ path: `${OUT}/${slug}-${kind}-2-dang-choi.png` });
    if (kind === 'mobile') info = await p.evaluate(() => { const cs = getComputedStyle(document.documentElement); return { bg1: cs.getPropertyValue('--bg1').trim(), bg2: cs.getPropertyValue('--bg2').trim(), accent: cs.getPropertyValue('--accent').trim(), title: document.title }; });
    // Kiểm tra tràn ngang trên điện thoại
    if (kind === 'mobile') { const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ov > 2) errs.push(`mobile: tràn ngang ${ov}px`); }
    await c.close();
  }
  await makeCover(slug, info);
  report.push(`${slug}: ${errs.length ? errs.join(' | ') : 'OK'}`);
  console.log(report.at(-1));
}
writeFileSync(`${OUT}/ket-qua.txt`, report.join('\n') + '\n');
await browser.close();
