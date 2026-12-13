// Chụp ảnh 20 game (điện thoại + máy tính) và ảnh bìa 1200x750 để kiểm tra trước khi đăng
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync, readdirSync } from 'node:fs';

const BASE = 'http://localhost:8099';
const SRC = process.argv[2], OUT = process.argv[3];
mkdirSync(OUT, { recursive: true }); mkdirSync(OUT + '/cover', { recursive: true });
const games = readdirSync(SRC).filter((f) => f.endsWith('.html')).map((f) => f.replace('.html', ''));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const report = [];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function act(p, slug) {
  const box = await p.evaluate(() => { const r = (document.querySelector('canvas') || document.querySelector('.stage') || document.body).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height }; });
  if (slug === 'chim-bay-qua-tre') { for (let i = 0; i < 7; i++) { await p.mouse.click(box.x, box.y); await sleep(330); } return; }
  if (slug === 'pha-gach-sac-mau') { await p.mouse.click(box.x, box.y); for (let i = 0; i < 6; i++) { await p.mouse.move(box.x + (i % 2 ? 60 : -60), box.y + box.h * 0.4); await sleep(250); } return; }
  if (slug === 'gop-so-2048') { for (const k of ['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp']) { await p.keyboard.press(k); await sleep(180); } return; }
  if (slug === 'co-caro') { const cells = await p.$$('.cl'); for (const k of [60, 49, 71]) { await cells[k].click(); await sleep(700); } return; }
  if (slug === 'dap-chuot-dong') { for (let i = 0; i < 10; i++) { await sleep(300); const up = await p.$('.hole.up'); if (up) await up.click({ force: true }); } return; }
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
  for (const kind of ['mobile', 'desktop', 'cover']) {
    const o = kind === 'mobile'
      ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
      : kind === 'desktop' ? { viewport: { width: 1366, height: 860 } } : { viewport: { width: 1200, height: 750 } };
    const c = await browser.newContext({ ...o, locale: 'vi-VN' });
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(`${kind}: ${e.message}`));
    p.on('console', (m) => { if (m.type() === 'error') errs.push(`${kind} console: ${m.text()}`); });
    await p.goto(`${BASE}/${slug}.html`, { waitUntil: 'load' });
    await sleep(700);
    if (kind !== 'cover') await p.screenshot({ path: `${OUT}/${slug}-${kind}-1-bat-dau.png` });
    const go = await p.$('#ov-go');
    if (go) await go.click(); else errs.push(`${kind}: không thấy nút bắt đầu`);
    await sleep(400);
    await act(p, slug).catch((e) => errs.push(`${kind} act: ${e.message}`));
    if (kind === 'cover') await p.screenshot({ path: `${OUT}/cover/${slug}.png` });
    else await p.screenshot({ path: `${OUT}/${slug}-${kind}-2-dang-choi.png` });
    // Kiểm tra tràn ngang trên điện thoại
    if (kind === 'mobile') { const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (ov > 2) errs.push(`mobile: tràn ngang ${ov}px`); }
    await c.close();
  }
  report.push(`${slug}: ${errs.length ? errs.join(' | ') : 'OK'}`);
  console.log(report.at(-1));
}
writeFileSync(`${OUT}/ket-qua.txt`, report.join('\n') + '\n');
await browser.close();
