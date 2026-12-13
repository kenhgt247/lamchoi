// Chụp ảnh trang chủ + trang chơi thử (máy tính và điện thoại) để duyệt trước khi gộp
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = 'http://localhost:8787';
const OUT = process.argv[2] || 'shots';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
const log = [];

async function ctxFor(kind) {
  const o = kind === 'mobile'
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' }
    : { viewport: { width: 1366, height: 860 }, deviceScaleFactor: 1 };
  const c = await browser.newContext({ ...o, locale: 'vi-VN', serviceWorkers: 'block' });
  // Làm chậm dự án 4 giây để thấy rõ màn "Đang tải…"
  await c.route(/lamchoi\.localhost:8787/, async (r) => { if (r.request().resourceType() === 'document') await new Promise((s) => setTimeout(s, 4000)); r.continue(); });
  return c;
}
async function page(c, name) {
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`${name} console: ${m.text()}`); });
  return p;
}
const shot = async (p, file, opts = {}) => { await p.screenshot({ path: `${OUT}/${file}.png`, ...opts }); log.push(file); };

for (const kind of ['desktop', 'mobile']) {
  const c = await ctxFor(kind);
  // 1) Trang chủ
  let p = await page(c, `${kind}-home`);
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(600);
  await shot(p, `${kind}-1-trang-chu`, { fullPage: true });
  await p.close();

  // 2) Trang dự án có mô tả định dạng, trước khi bấm Chạy thử
  p = await page(c, `${kind}-project`);
  await p.goto(BASE + '/p/hung-li-xi', { waitUntil: 'networkidle' });
  await shot(p, `${kind}-2-trang-du-an`, { fullPage: true });
  // Phần mô tả
  const about = p.locator('.md-desc').first();
  await about.scrollIntoViewIfNeeded();
  await shot(p, `${kind}-3-mo-ta-co-dinh-dang`, { clip: await about.locator('xpath=..').boundingBox().then((b) => ({ x: 0, y: Math.max(0, b.y - 10), width: kind === 'mobile' ? 390 : 1366, height: Math.min(b.height + 20, 900) })), fullPage: true });
  // 3) Bấm Chạy thử → đang tải
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.locator('.run-btn').click();
  await p.waitForTimeout(900);
  await shot(p, `${kind}-4-dang-tai`);
  // 4) Đã tải xong
  await p.waitForSelector('#poster', { state: 'detached', timeout: 20000 }).catch(() => errors.push(`${kind}: poster not removed`));
  await p.waitForTimeout(1200);
  await shot(p, `${kind}-5-dang-choi`);
  if (kind === 'mobile') {
    // Thoát lớp phủ → thấy nút Toàn màn hình to ở góc khung → bấm lại để vào
    await p.locator('.play-full-close').click();
    await p.waitForTimeout(500);
    await shot(p, `${kind}-6-thoat-toan-man-hinh-con-nut`);
    await p.locator('.stage-fs').click();
    await p.waitForTimeout(500);
    await shot(p, `${kind}-7-bam-lai-toan-man-hinh`);
  } else {
    await p.locator('.stage-fs').click();
    await p.waitForTimeout(900);
    await shot(p, `${kind}-6-toan-man-hinh`);
    log.push(`desktop fullscreen element: ${await p.evaluate(() => (document.fullscreenElement ? document.fullscreenElement.className : document.querySelector('.play-full') ? 'overlay' : 'none'))}`);
  }
  await p.close();

  // 5) Dự án chưa có ảnh bìa → bìa tự tạo
  p = await page(c, `${kind}-nocover`);
  await p.goto(BASE + '/p/goi-banh-chung', { waitUntil: 'networkidle' });
  await shot(p, `${kind}-8-bia-tu-tao`);
  await p.close();
  await c.close();
}

// 6) Ô mô tả trong trang đăng dự án có gợi ý cách định dạng
const c = await ctxFor('desktop');
const p = await page(c, 'submit');
await p.goto(BASE + '/auth/dev?name=Nguoi%20Thu&next=/submit', { waitUntil: 'networkidle' });
const desc = p.locator('#desc');
if (await desc.count()) {
  await desc.scrollIntoViewIfNeeded();
  const b = await desc.locator('xpath=..').boundingBox();
  await shot(p, 'desktop-9-goi-y-dinh-dang', { clip: { x: Math.max(0, b.x - 20), y: b.y - 10, width: b.width + 40, height: b.height + 20 }, fullPage: true });
} else log.push('submit: #desc not visible (maybe needs mode switch)');
await browser.close();
writeFileSync(`${OUT}/ket-qua.txt`, `Ảnh: \n${log.join('\n')}\n\nLỗi trên trang (${errors.length}):\n${errors.join('\n')}\n`);
console.log(log.join('\n'));
console.log('ERRORS', errors);
