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
  const box = await p.evaluate(() => { const r = (document.querySelector('canvas') || document.querySelector('.stage') || document.body).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; });
  if (slug === 'chim-bay-qua-tre') { for (let i = 0; i < 4; i++) { await p.mouse.click(box.x, box.y); await sleep(300); } return; }
  if (slug === 'tri-nho-o-sang') { await sleep(700); return; }
  if (slug === 'pha-gach-sac-mau') { await p.mouse.click(box.x, box.y); for (let i = 0; i < 6; i++) { await p.mouse.move(box.x + (i % 2 ? 60 : -60), box.y + box.h * 0.4); await sleep(250); } return; }
  if (slug === 'gop-so-2048') { for (const k of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) { await p.keyboard.press(k); await sleep(180); } return; }
  if (slug === 'co-caro') { const cells = await p.$$('.cl'); for (const k of [60, 49, 71]) { await cells[k].click(); await sleep(700); } return; }
  if (slug === 'dap-chuot-dong') { for (let i = 0; i < 6; i++) { await sleep(300); const up = await p.$('.hole.up'); if (up) await up.click({ force: true }); } for (let i = 0; i < 20 && (await p.$$('.hole.up:not(.hit)')).length < 2; i++) await sleep(100); return; }
  if (slug === 'hung-tu-dung') { for (let i = 0; i < 6; i++) { await p.mouse.move(box.x + (i % 2 ? 80 : -80), box.y + box.h * 0.35); await sleep(300); } return; }
  if (slug === 'bong-bong-chu-cai') { await sleep(600); return; }
  // Trò chơi dạng chọn đáp án: bấm thử 2 lượt vào nút trong khu chơi
  for (let i = 0; i < 2; i++) {
    await sleep(500);
    const btns = (await p.$$('.stage button:not(#mute)')).filter(Boolean);
    const vis = [];
    for (const b of btns) if (await b.isVisible() && await b.isEnabled()) vis.push(b);
    if (vis.length) await vis[Math.floor(Math.random() * vis.length)].click({ force: true }).catch(() => {});
  }
  await sleep(700);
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
