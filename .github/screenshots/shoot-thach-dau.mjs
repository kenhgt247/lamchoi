// Chụp ảnh: chơi xong → thanh kết quả → thách bạn → bạn mở link → bảng xếp hạng → trang quản trị
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';

const BASE = 'http://localhost:8787';
const OUT = process.argv[2] || 'shots';
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const errors = [];
const log = [];
const shot = async (p, file, opts = {}) => { await p.screenshot({ path: `${OUT}/${file}.png`, ...opts }); log.push('ảnh: ' + file); };

async function ctxFor(kind) {
  const o = kind === 'mobile'
    ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' }
    : { viewport: { width: 1366, height: 860 }, deviceScaleFactor: 1 };
  const c = await browser.newContext({ ...o, locale: 'vi-VN', serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
  // Máy chụp không có bảng chia sẻ của điện thoại → dùng cách chép link
  await c.addInitScript(() => { try { Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true }); } catch (e) {} });
  return c;
}
async function page(c, name) {
  const p = await c.newPage();
  p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') errors.push(`${name} console: ${m.text()}`); });
  return p;
}
// Bấm chạy game rồi để game báo điểm (giống lúc game kết thúc ván)
async function playAndScore(p, score) {
  await p.locator('[data-run]').click();
  let fr = null;
  for (let i = 0; i < 40 && !fr; i++) { fr = p.frames().find((f) => f !== p.mainFrame() && /hung-li-xi/.test(f.url())); if (!fr) await p.waitForTimeout(250); }
  await fr.waitForLoadState('load');
  await p.waitForTimeout(800);
  await fr.evaluate((s) => parent.postMessage({ lamchoi: 'score', score: s, low: false, unit: 'points' }, '*'), score);
  await p.locator('.lb-bar').waitFor({ state: 'visible', timeout: 8000 });
  await p.waitForTimeout(500);
}

let dareUrl = '';
for (const [kind, me, friend] of [['desktop', 37, 61], ['mobile', 41, 70]]) {
  const W = kind === 'mobile' ? 390 : 1366;
  // Người chơi 1 (khách, chưa đăng nhập)
  const c = await ctxFor(kind);
  const p = await page(c, `${kind}-nguoi-choi`);
  await p.goto(BASE + '/p/hung-li-xi', { waitUntil: 'networkidle' });
  await playAndScore(p, me);
  const stage = p.locator('#stage');
  await stage.scrollIntoViewIfNeeded();
  await shot(p, `${kind}-1-choi-xong`);
  await p.locator('[data-lb-dare]').click();
  await p.locator('.lb-name-form input').waitFor();
  await p.locator('.lb-name-form input').fill(kind === 'mobile' ? 'Bé Su' : 'Bé Na');
  await shot(p, `${kind}-2-dat-ten`);
  await p.locator('.lb-name-form button').click();
  await p.waitForTimeout(1200);
  await shot(p, `${kind}-3-da-chep-link`);
  const clip = await p.evaluate(() => navigator.clipboard.readText()).catch((e) => 'lỗi đọc: ' + e.message);
  log.push(`${kind} nội dung chép để gửi bạn: ${JSON.stringify(clip)}`);
  dareUrl = (clip.match(/https?:\/\/\S+/) || [''])[0];
  // Mở bảng xếp hạng
  await p.locator('[data-lb-open]').click();
  await p.waitForTimeout(1500);
  const lb = p.locator('#leaderboard');
  await lb.scrollIntoViewIfNeeded();
  await shot(p, `${kind}-4-bang-xep-hang`, { clip: await lb.boundingBox().then((b) => ({ x: Math.max(0, b.x - 10), y: Math.max(0, b.y - 10), width: Math.min(W, b.width + 20), height: b.height + 20 })), fullPage: true });
  await c.close();

  // Người bạn mở link thách đấu
  const c2 = await ctxFor(kind);
  const p2 = await page(c2, `${kind}-ban-be`);
  await p2.goto(dareUrl.replace(/^https?:\/\/[^/]+/, BASE), { waitUntil: 'networkidle' });
  log.push(`${kind} tiêu đề khi gửi link: ${await p2.title()}`);
  log.push(`${kind} og:title: ${await p2.locator('meta[property="og:title"]').getAttribute('content').catch(() => '')}`);
  await shot(p2, `${kind}-5-ban-mo-link`);
  await p2.locator('[data-dare-play]').click();
  await p2.waitForTimeout(300);
  let fr = null;
  for (let i = 0; i < 40 && !fr; i++) { fr = p2.frames().find((f) => f !== p2.mainFrame() && /hung-li-xi/.test(f.url())); if (!fr) await p2.waitForTimeout(250); }
  await fr.waitForLoadState('load');
  await p2.waitForTimeout(800);
  await fr.evaluate((s) => parent.postMessage({ lamchoi: 'score', score: s }, '*'), friend);
  await p2.locator('.lb-bar').waitFor({ state: 'visible', timeout: 8000 });
  await p2.waitForTimeout(500);
  await p2.locator('#stage').scrollIntoViewIfNeeded();
  await shot(p2, `${kind}-6-ban-vuot-diem`);
  log.push(`${kind} thanh kết quả của bạn: ${(await p2.locator('.lb-bar').innerText()).replace(/\s+/g, ' ')}`);
  await c2.close();
}

// Hướng dẫn cho người tự làm game
{
  const c = await ctxFor('desktop');
  const p = await page(c, 'huong-dan');
  await p.goto(BASE + '/guide', { waitUntil: 'networkidle' });
  const g = p.locator('#bang-xep-hang');
  await g.scrollIntoViewIfNeeded();
  await shot(p, 'desktop-7-huong-dan', { clip: await g.boundingBox().then((b) => ({ x: b.x - 10, y: b.y - 10, width: b.width + 20, height: b.height + 20 })), fullPage: true });
  // Trang quản trị: nút cập nhật game làm sẵn
  await p.goto(BASE + '/auth/dev?name=admin');
  await p.goto(BASE + '/admin', { waitUntil: 'networkidle' });
  const btn = p.locator('[data-admin="/api/admin/seed-refresh"]');
  if (await btn.count()) {
    const panel = btn.locator('xpath=..');
    await panel.scrollIntoViewIfNeeded();
    await shot(p, 'desktop-8-quan-tri-cap-nhat-game', { clip: await panel.boundingBox().then((b) => ({ x: b.x - 10, y: b.y - 10, width: b.width + 20, height: b.height + 20 })), fullPage: true });
    log.push('quản trị: ' + (await panel.innerText()).replace(/\s+/g, ' '));
    await btn.click();
    await p.waitForLoadState('networkidle');
    await p.waitForTimeout(2000);
    log.push('sau khi bấm, còn nút cập nhật: ' + (await p.locator('[data-admin="/api/admin/seed-refresh"]').count()));
  } else log.push('quản trị: không thấy nút cập nhật');
  // Thông báo "bị vượt điểm" của Lan Anh
  await p.goto(BASE + '/auth/dev?name=Lan%20Anh');
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  log.push('thông báo của Lan Anh: ' + (await p.locator('.notif-a').allTextContents().catch(() => [])).join(' | '));
  await c.close();
}

await browser.close();
writeFileSync(`${OUT}/ket-qua.txt`, [...log, '', 'Lỗi trang:', ...(errors.length ? errors : ['(không có)'])].join('\n'));
console.log(log.join('\n'));
console.log('Lỗi:', errors.length ? errors.join('\n') : 'không');
