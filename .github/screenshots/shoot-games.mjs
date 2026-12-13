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
  const canvasBox = async () => p.evaluate(() => { const c = document.querySelector('canvas'); const r = c.getBoundingClientRect(); const W = c.width / Math.min(devicePixelRatio || 1, 2), H = c.height / Math.min(devicePixelRatio || 1, 2), s = Math.min(r.width / W, r.height / H); return { x: r.x + (r.width - W * s) / 2, y: r.y + (r.height - H * s) / 2, s }; });
  if (slug === 'me-cung-ga-con') { for (const k of ['ArrowRight', 'ArrowDown', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowDown']) { await p.keyboard.press(k); await sleep(350); } return; }
  if (slug === 'noi-diem-ra-hinh') { const d = await p.$$('.dot'); for (let i = 0; i < Math.min(6, d.length); i++) { await d[i].click({ force: true }); await sleep(200); } await sleep(400); return; }
  if (slug === 'luyen-go-tieng-viet') { await sleep(3500); const w = await p.evaluate(() => { const e = [...document.querySelectorAll('.w')].sort((a, b) => b.offsetTop - a.offsetTop)[0]; return e ? e.firstChild.textContent : ''; }); if (w) { await p.fill('#in', w); await p.press('#in', 'Enter'); } await sleep(2500); return; }
  if (slug === 'o-an-quan') { const c = await p.$('.c.can'); if (c) { await c.click(); await sleep(300); const a = await p.$('.arr button'); if (a) await a.click(); } await sleep(4000); return; }
  if (slug === 'co-ganh') { await p.click('[data-p="3,0"]'); await sleep(300); await p.click('[data-t="3,1"]'); await sleep(1800); return; }
  if (slug === 'ban-bi') { const b = await canvasBox(); const sx = b.x + 200 * b.s, sy = b.y + 465 * b.s; await p.mouse.move(sx, sy); await p.mouse.down(); for (let i = 1; i <= 8; i++) { await p.mouse.move(sx + i * 2, sy + i * 12); await sleep(30); } await p.mouse.up(); await sleep(900); return; }
  if (slug === 'tha-dieu-ne-chim') { await p.mouse.move(box.x, box.y); await p.mouse.down(); for (let i = 0; i < 10; i++) { await p.mouse.move(box.x + (i % 2 ? 70 : -70), box.y); await sleep(350); } await p.mouse.up(); return; }
  if (slug === 'sudoku-cho-be') { const cells = await p.$$('.grid button, .grid .cell'); for (let i = 0; i < 3 && i < cells.length; i++) { await cells[i * 5].click({ force: true }).catch(() => {}); const n = await p.$$('.pad button'); if (n.length) await n[i % n.length].click({ force: true }).catch(() => {}); await sleep(250); } return; }
  if (slug === 'di-cho-tinh-tien') { const n = await p.$$('.note'); for (const k of [3, 2, 0]) { await n[k].click(); await sleep(200); } return; }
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
