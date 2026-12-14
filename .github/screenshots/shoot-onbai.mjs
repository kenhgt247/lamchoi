// Chụp ảnh tính năng Game ôn bài (điện thoại + máy tính) để duyệt giao diện
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
const BASE = 'http://localhost:8799';
const OUT = process.argv[2];
mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const report = [];
const SRC = `Câu 1: Thủ đô của Việt Nam là thành phố nào?
A. Hà Nội
B. Huế
C. Đà Nẵng
D. TP Hồ Chí Minh
Đáp án: A

Câu 2: Sông nào dài nhất Việt Nam (tính phần chảy trên lãnh thổ)?
A. Sông Hồng   B. Sông Đồng Nai   C. Sông Mã   D. Sông Đà
Đáp án: B
Giải thích: Sông Đồng Nai dài khoảng 586 km, toàn bộ trên đất Việt Nam.

Câu 3: Đỉnh núi cao nhất Việt Nam là?
A. Bạch Mã
*B. Phan Xi Păng
C. Bà Đen
D. Lang Biang

Câu 4: Việt Nam có bao nhiêu tỉnh, thành phố (sau sắp xếp năm 2025)?
A. 63
B. 34
C. 45
Đáp án: B

Câu 5: Vịnh Hạ Long thuộc tỉnh nào?
A. Hải Phòng
B. Quảng Ninh
C. Nam Định
Đáp án: B

Câu 6: Đồng bằng sông Cửu Long còn gọi là gì?
A. Miền Tây
B. Miền Trung
C. Tây Nguyên
Đáp án: A`;

const devices = {
  mobile: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
  desktop: { viewport: { width: 1366, height: 860 } },
};
function watch(p, kind) {
  p.on('pageerror', (e) => report.push(`${kind} pageerror: ${e.message}`));
  p.on('console', (m) => { if (m.type() === 'error') report.push(`${kind} console: ${m.text()}`); });
}
async function overflow(p, name) {
  const o = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (o > 1) report.push(`${name}: tràn ngang ${o}px`);
}
async function answerRight(p) {
  return p.evaluate(() => {
    const qc = document.querySelector('.qcard');
    if (!qc) return false;
    const txt = qc.textContent;
    const it = (window.OB.items || []).find((x) => txt.includes(x.q));
    if (!it) return false;
    const b = [...document.querySelectorAll('.choice')].find((x) => x.textContent.trim().endsWith(it.a) && !x.disabled);
    if (!b) return false;
    b.click(); return true;
  });
}
async function answerWrong(p) {
  return p.evaluate(() => {
    const qc = document.querySelector('.qcard');
    const it = (window.OB.items || []).find((x) => qc && qc.textContent.includes(x.q));
    const b = [...document.querySelectorAll('.choice')].find((x) => !it || !x.textContent.trim().endsWith(it.a));
    if (b) b.click();
  });
}
async function clickNext(p) { const n = await p.$('.nextrow .btn'); if (n) await n.click(); }

let code = null;
for (const kind of ['mobile', 'desktop']) {
  // Thầy cô: đăng nhập, dán câu hỏi, tạo mã
  const c = await browser.newContext({ ...devices[kind], locale: 'vi-VN' });
  const p = await c.newPage(); watch(p, kind + ' maker');
  await p.goto(`${BASE}/auth/dev?name=${encodeURIComponent('Cô Lan')}`);
  await p.goto(`${BASE}/`, { waitUntil: 'load' });
  const sec = await p.$('.ob-promo');
  if (sec) { await sec.scrollIntoViewIfNeeded(); await sleep(300); await p.screenshot({ path: `${OUT}/${kind}-0-trang-chu.png` }); }
  await p.goto(`${BASE}/on-bai`, { waitUntil: 'load' });
  await sleep(400);
  await p.screenshot({ path: `${OUT}/${kind}-1-on-bai-trong.png`, fullPage: true });
  await p.fill('#ob-title', 'Địa lý lớp 5 - Ôn tập');
  await p.fill('#ob-src', SRC);
  await p.dispatchEvent('#ob-src', 'input');
  await sleep(500);
  await overflow(p, kind + ' on-bai');
  await p.screenshot({ path: `${OUT}/${kind}-2-on-bai-da-dan.png`, fullPage: true });
  await p.click('#ob-try'); await sleep(1200);
  await p.screenshot({ path: `${OUT}/${kind}-3-choi-thu.png` });
  await p.click('#ob-modal-close').catch(() => p.keyboard.press('Escape'));
  await sleep(300);
  await p.click('#ob-save'); await sleep(1200);
  code = (await p.textContent('#ob-code').catch(() => '') || '').trim() || code;
  report.push(`${kind}: mã lớp ${code}`);
  const done = await p.$('#ob-done');
  if (done) { await done.scrollIntoViewIfNeeded(); await sleep(300); }
  await p.screenshot({ path: `${OUT}/${kind}-4-da-tao-ma.png` });

  // Học sinh: nhập mã ở /lop
  const s = await browser.newContext({ ...devices[kind], locale: 'vi-VN' });
  const q = await s.newPage(); watch(q, kind + ' play');
  await q.goto(`${BASE}/lop`, { waitUntil: 'load' }); await sleep(300);
  await q.screenshot({ path: `${OUT}/${kind}-5-nhap-ma.png` });
  for (const [i, st] of ['quiz', 'race', 'cards'].entries()) {
    await q.goto(`${BASE}/lop/${code}`, { waitUntil: 'load' }); await sleep(500);
    const bs = await q.$$('.styles button'); if (bs[i]) await bs[i].click(); await sleep(200);
    if (i === 0) { await q.fill('#ob-name', kind === 'mobile' ? 'Minh Anh' : 'Bảo Ngọc'); }
    await q.screenshot({ path: `${OUT}/${kind}-6-${st}-bat-dau.png` });
    await q.click('.ovc .row .btn'); await sleep(700);
    await overflow(q, `${kind} ${st}`);
    await q.screenshot({ path: `${OUT}/${kind}-7-${st}-dang-choi.png` });
    if (st === 'quiz') {
      await answerRight(q); await sleep(500);
      await q.screenshot({ path: `${OUT}/${kind}-8-quiz-tra-loi-dung.png` });
      await clickNext(q); await sleep(500);
      await answerWrong(q); await sleep(500);
      await q.screenshot({ path: `${OUT}/${kind}-8-quiz-tra-loi-sai.png` });
      for (let k = 0; k < 20; k++) {
        await clickNext(q); await sleep(500);
        if (await q.evaluate(() => { const o = document.querySelector('.ov'); return o && !o.hidden; })) break;
        if (!(await answerRight(q))) await answerWrong(q);
        await sleep(500);
      }
      await sleep(1500);
      await q.screenshot({ path: `${OUT}/${kind}-9-quiz-ket-qua.png` });
    } else if (st === 'race') {
      for (let k = 0; k < 3; k++) { await answerRight(q); await sleep(900); }
      await q.screenshot({ path: `${OUT}/${kind}-8-race-giua-duong.png` });
      for (let k = 0; k < 12; k++) { if (!(await answerRight(q))) { await sleep(600); if (!(await answerRight(q))) break; } await sleep(900); }
      await sleep(1500);
      await q.screenshot({ path: `${OUT}/${kind}-9-race-ket-qua.png` });
    } else {
      const cards = await q.$$('.card');
      if (cards[0]) await cards[0].click(); await sleep(400);
      if (cards[1]) await cards[1].click(); await sleep(300);
      await q.screenshot({ path: `${OUT}/${kind}-8-cards-lat-2.png` });
      await sleep(1300);
      for (let k = 2; k < 8; k++) { if (cards[k]) await cards[k].click(); await sleep(150); }
      await sleep(200);
      await q.screenshot({ path: `${OUT}/${kind}-8-cards-lat-nhieu.png` });
      // lật đúng hết các cặp
      await sleep(1500);
      const pairs = await q.evaluate(() => [...document.querySelectorAll('.card')].map((x) => x.dataset.k || x.getAttribute('data-k')));
      report.push(`${kind} cards data-k: ${JSON.stringify(pairs)}`);
    }
  }
  await s.close();
  // Kết quả cả lớp
  await p.goto(`${BASE}/lop/${code}/ket-qua`, { waitUntil: 'load' }); await sleep(400);
  await overflow(p, kind + ' ket-qua');
  await p.screenshot({ path: `${OUT}/${kind}-10-ket-qua-lop.png`, fullPage: true });
  await p.goto(`${BASE}/on-bai`, { waitUntil: 'load' }); await sleep(300);
  const mine = await p.$('#ob-mine'); if (mine) { await mine.scrollIntoViewIfNeeded(); await sleep(200); await p.screenshot({ path: `${OUT}/${kind}-11-danh-sach-cua-toi.png` }); }
  await c.close();
}
writeFileSync(`${OUT}/report.txt`, report.join('\n') + '\n');
console.log(report.join('\n'));
await browser.close();
