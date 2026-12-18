// End-to-end check of birthday mode (production build, Edge/Chrome via Playwright).
//   npm run build && node tests/e2e/birthday.mjs      (screenshots in test-results/birthday)
// ?bday=soon pretends midnight is 15 s away; ?bday=1 pretends it's 10:00 AM on her birthday.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const OUT = 'test-results/birthday';
const DIST = resolve('dist');
mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json' };
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = join(DIST, p);
    if (!file.startsWith(DIST)) throw new Error('outside');
    await stat(file);
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

const results = [], errors = [];
const check = (name, ok, detail = '') => { results.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };
const browser = await chromium.launch({ channel: 'msedge' });
const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
const page = await context.newPage();
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
const wait = (ms) => page.waitForTimeout(ms);

async function blowCandles(pg) {
  await pg.waitForSelector('.bday-hint:not(.hidden)', { timeout: 12000 });
  for (let i = 0; i < 5; i++) { await pg.keyboard.press(' '); await pg.waitForTimeout(250); }
}

try {
  // ---------------------------------------------------------------- the eve → midnight
  await page.goto(BASE + '?dev=1&bday=soon');
  await page.waitForSelector('.bday-count', { timeout: 5000 });
  const pill = await page.textContent('.bday-count');
  check('the eve: a countdown to her birthday', pill.includes("birthday begins in"), pill.trim());
  await page.screenshot({ path: `${OUT}/01-countdown.png` });
  check('no party yet on the eve', !(await page.$('.bday-ribbon')));
  await page.waitForSelector('.bday-count.big', { timeout: 12000 });
  await wait(600);
  await page.screenshot({ path: `${OUT}/02-last-seconds.png` });
  check('last 10 seconds: big numbers', /^\d+$/.test((await page.textContent('.bday-count b')).trim()));
  await page.waitForSelector('.bday', { timeout: 15000 });
  await wait(700);
  check('12:00 AM: the celebration starts by itself', (await page.textContent('.bday-time')).includes('12:00 AM'));
  await page.screenshot({ path: `${OUT}/03-midnight.png` });
  await wait(1800);
  check('then: HAPPY BIRTHDAY, <her name>', (await page.textContent('.bday h1')).includes('HAPPY BIRTHDAY'));
  await page.screenshot({ path: `${OUT}/04-happy-birthday.png` });
  await page.waitForSelector('.bday-hint:not(.hidden)', { timeout: 10000 });
  await page.screenshot({ path: `${OUT}/05-candles.png` });
  // blow the candles: tap near the cake
  for (let i = 0; i < 5; i++) { await page.mouse.click(640, 640); await wait(250); }
  await wait(300);
  check('blowing out every candle → make a wish', (await page.textContent('.bday h1')).includes('wish'));
  await page.screenshot({ path: `${OUT}/06-wish.png` });
  await page.waitForSelector('.bday-go:not(.hidden)', { timeout: 6000 });
  await wait(700);
  check('the birthday message appears', (await page.textContent('.bday-text p')).length > 20);
  await page.screenshot({ path: `${OUT}/07-message.png` });
  await page.click('.bday-go');
  await page.waitForSelector('.bday', { state: 'detached', timeout: 3000 });
  check('party mode is on for the day (ribbon)', await page.isVisible('.bday-ribbon'));
  await page.keyboard.press('Enter');
  await page.waitForSelector('.title-menu [data-id="carefree"]');
  await wait(4500);
  check('title page wishes her happy birthday', (await page.textContent('.title-sub')).includes('Happy Birthday'));
  await page.screenshot({ path: `${OUT}/08-title-party.png` });

  // ---------------------------------------------------------------- once a year
  await page.goto(BASE + '?dev=1&bday=1');
  await wait(4500);
  check('the same day, reopening does not replay the celebration', !(await page.$('.bday')) && await page.isVisible('.bday-ribbon'));
  await page.evaluate(() => localStorage.removeItem('echoes-birthday-seen'));
  await page.goto(BASE + '?dev=1&bday=1');
  await page.waitForSelector('.bday', { timeout: 6000 });
  check('first open on her birthday (after midnight) celebrates too', (await page.textContent('.bday-time')).startsWith('TODAY IS'));
  await page.click('.bday-skip');
  await page.waitForSelector('.bday', { state: 'detached' });

  // ---------------------------------------------------------------- the story ship
  await page.keyboard.press('Enter');
  await page.waitForSelector('.title-menu [data-id="carefree"]');
  await page.evaluate(() => { window.__OF.start(1); });
  for (let i = 0; i < 25 && (await page.evaluate(() => window.__OF.state().mode)) !== 'play'; i++) {
    if (await page.$('.mission-intro .mi-go')) await page.click('.mission-intro .mi-go', { force: true });
    if (await page.$('.dlg')) await page.keyboard.press('e');
    await wait(400);
  }
  await wait(1500);
  check('story ship: party mode (hats, fireworks)', await page.evaluate(() => window.__OF.game.world.party));
  await page.screenshot({ path: `${OUT}/09-story-ship-party.png` });

  // ---------------------------------------------------------------- the Carefree Ship + its cake
  await page.goto(BASE + '?dev=1&bday=1');
  await wait(1200);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.title-menu [data-id="carefree"]');
  await page.click('.title-menu [data-id="carefree"]');
  await page.waitForSelector('.jig .jig-t');
  await wait(500);
  const read = () => page.$$eval('.jig .jig-t', (ts) => { const W = ts[0].parentElement.clientWidth, H = ts[0].parentElement.clientHeight; return ts.map((t) => { const [x, y] = t.style.backgroundPosition.split(' ').map((v) => -parseFloat(v)); return Math.round(y / (H / 4)) * 4 + Math.round(x / (W / 4)); }); });
  for (let i = 0; i < 16; i++) { const tiles = await read(); if (tiles[i] === i) continue; const j = tiles.indexOf(i); await page.click(`.jig button.jig-t:nth-of-type(${i + 1})`); await page.click(`.jig button.jig-t:nth-of-type(${j + 1})`); }
  await page.waitForFunction(() => window.__OF.cf().mode === 'play', null, { timeout: 15000 });
  await page.evaluate(() => window.__OF.cfTeleport(1660, 1275)); await wait(700);
  const near = await page.evaluate(() => window.__OF.game.carefree.world.near?.type);
  check('Carefree Ship: a birthday cake in the Grand Atrium', near === 'cake', near);
  await page.screenshot({ path: `${OUT}/10-carefree-cake.png` });
  await page.keyboard.press('e');
  await page.waitForSelector('.bday', { timeout: 4000 });
  await blowCandles(page);
  await page.waitForSelector('.bday-go:not(.hidden)', { timeout: 8000 });
  await page.click('.bday-go');
  await page.waitForSelector('.bday', { state: 'detached' });
  await wait(400);
  check('back on the ship afterwards', (await page.evaluate(() => window.__OF.cf().mode)) === 'play');

  // ---------------------------------------------------------------- phone
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  phone.on('pageerror', (e) => errors.push('phone pageerror: ' + e.message));
  await phone.goto(BASE + '?dev=1&bday=soon');
  await phone.waitForSelector('.bday', { timeout: 25000 });
  await phone.waitForTimeout(2200);
  await phone.screenshot({ path: `${OUT}/11-phone-celebration.png` });
  await blowCandles(phone);
  await phone.waitForSelector('.bday-go:not(.hidden)', { timeout: 8000 });
  await phone.waitForTimeout(600);
  await phone.screenshot({ path: `${OUT}/12-phone-message.png` });
  const fits = await phone.evaluate(() => { const b = document.querySelector('.bday-go').getBoundingClientRect(); return b.left >= 0 && b.right <= innerWidth && b.bottom <= innerHeight; });
  check('phone: the celebration fits the screen', fits);
} catch (e) {
  await page.screenshot({ path: `${OUT}/zz-failure.png` }).catch(() => {});
  console.log('state at failure:', await page.evaluate(() => JSON.stringify({ mode: window.__OF?.state().mode, cf: window.__OF?.cf?.() })).catch(() => 'n/a'));
  check('birthday run without exceptions', false, e.message.split('\n')[0]);
}
check('no console errors', errors.length === 0, errors.slice(0, 4).join(' | '));
await browser.close();
server.close();
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} checks passed. Screenshots: ${OUT}`);
process.exit(passed === results.length ? 0 : 1);
