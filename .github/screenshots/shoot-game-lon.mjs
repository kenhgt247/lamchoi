// Chụp ảnh: admin đăng game ~90 MB (bên trong 150 MB), cập nhật lại, người dùng thường vẫn bị chặn 20 MB
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
const BASE = 'http://localhost:8799';
const [OUT, ZIP] = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const report = [];
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const shot = (p, name) => p.screenshot({ path: `${OUT}/${name}.png` });
async function as(name) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => report.push(`${name} pageerror: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') report.push(`${name} console: ${m.text()}`); });
  await p.goto(`${BASE}/auth/dev?name=${name}`);
  return p;
}
async function fillForm(p, name) {
  await p.goto(`${BASE}/submit?mode=upload`);
  await p.locator('#file').setInputFiles(ZIP);
  await p.fill('#name', name);
  await p.locator('input[name=license][value=view]').check({ force: true });
  await p.locator('input[name=agree]').check({ force: true });
  await p.locator('#drop').scrollIntoViewIfNeeded();
}
try {
  // 1) Quản trị viên đăng game lớn
  const p = await as('admin');
  await fillForm(p, 'Game Lớn Thử');
  await shot(p, '1-admin-chon-file-90mb');
  const t0 = Date.now();
  await p.click('#publish');
  await p.waitForFunction(() => { const m = (document.querySelector('#progress-text')?.textContent || '').match(/(\d+)%/); return m && +m[1] >= 30 && +m[1] < 95; }, null, { timeout: 120000 });
  await p.locator('#progress').scrollIntoViewIfNeeded();
  await shot(p, '2-admin-dang-tai-len');
  await p.waitForURL(/\/p\//, { timeout: 300000 });
  report.push(`Đăng xong sau ${((Date.now() - t0) / 1000).toFixed(1)} giây: ${p.url()}`);
  await p.waitForTimeout(1500);
  await shot(p, '3-trang-du-an-sau-khi-dang');
  const slug = p.url().match(/\/p\/([a-z0-9-]+)/)[1];

  // 2) Mở game: tải đủ file 120 MB + 30 MB
  const g = await p.context().newPage();
  await g.goto(`http://${slug}.lamchoi.localhost:8799/`);
  await g.waitForFunction(() => /✅|❌/.test(document.getElementById('s').textContent), null, { timeout: 120000 });
  report.push('Game: ' + (await g.textContent('#s')));
  await g.screenshot({ path: `${OUT}/4-game-chay-du-file.png` });

  // 3) Cập nhật bản mới bằng file lớn từ trang dự án
  await p.goto(`${BASE}/p/${slug}`);
  await p.locator('#manage').scrollIntoViewIfNeeded();
  await p.locator('#update-file').setInputFiles(ZIP);
  await p.waitForFunction(() => /\d+%/.test(document.querySelector('.toast, #toast')?.textContent || ''), null, { timeout: 60000 }).catch(() => {});
  await shot(p, '5-admin-cap-nhat-dang-tai');
  await p.waitForEvent('load', { timeout: 300000 }).catch(() => {});
  await p.waitForTimeout(1500);
  await p.locator('#manage').scrollIntoViewIfNeeded().catch(() => {});
  report.push('Sau cập nhật, lỗi cập nhật (nếu có): ' + JSON.stringify(await p.textContent('#update-error').catch(() => '')));
  await shot(p, '6-sau-khi-cap-nhat');

  // 4) Người dùng thường: vẫn bị chặn 20 MB
  const u = await as('Bob');
  await fillForm(u, 'Game Của Bob');
  await u.click('#publish');
  await u.waitForFunction(() => (document.querySelector('#form-error')?.textContent || '').length > 0, null, { timeout: 120000 });
  report.push('Người dùng thường: ' + (await u.textContent('#form-error')));
  await u.locator('#form-error').scrollIntoViewIfNeeded();
  await shot(u, '7-nguoi-dung-thuong-van-gioi-han-20mb');
} catch (e) {
  report.push('LỖI: ' + e.stack);
}
writeFileSync(`${OUT}/report.txt`, report.join('\n') + '\n');
await browser.close();
