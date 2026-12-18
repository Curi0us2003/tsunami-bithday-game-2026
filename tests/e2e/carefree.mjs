// End-to-end check of THE CAREFREE SHIP on the production build (Edge/Chrome via Playwright).
//   npm run build && node tests/e2e/carefree.mjs     (screenshots in test-results/carefree)
// The photo lock and the games are driven through their real UI; ?dev=1 is only used
// to teleport between rooms and to trigger the random events on demand.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const OUT = 'test-results/carefree';
const DIST = resolve('dist');
mkdirSync(OUT, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.json': 'application/json' };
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
async function newPage(opts = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, ...opts });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('fonts.g')) errors.push(`${r.status()} ${r.url()}`); });
  return page;
}
const wait = (page, ms) => page.waitForTimeout(ms);
const cf = (page) => page.evaluate(() => window.__OF.cf());

async function openGate(page) {
  await page.goto(BASE + '?dev=1');
  await wait(page, 1200);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.title-menu [data-id="carefree"]');
  await page.click('.title-menu [data-id="carefree"]');
  await page.waitForSelector('.cf-jig .jig-t');
}

/** step 1 (correct date) + step 2 (solve the 4x4 swap puzzle by clicking tiles) */
async function passGate(page, label) {
  await page.waitForSelector('.jig .jig-t', { timeout: 6000 });
  await wait(page, 500);
  if (label) await page.screenshot({ path: `${OUT}/${label}-puzzle.png` });
  const read = () => page.$$eval('.jig .jig-t', (ts) => {
    const W = ts[0].parentElement.clientWidth, H = ts[0].parentElement.clientHeight;
    return ts.map((t) => { const [x, y] = t.style.backgroundPosition.split(' ').map((v) => -parseFloat(v)); return Math.round(y / (H / 4)) * 4 + Math.round(x / (W / 4)); });
  });
  for (let i = 0; i < 16; i++) {
    const tiles = await read();
    if (tiles[i] === i) continue;
    const j = tiles.indexOf(i);
    await page.click(`.jig button.jig-t:nth-of-type(${i + 1})`);
    await page.click(`.jig button.jig-t:nth-of-type(${j + 1})`);
  }
  await page.waitForSelector('.jig.done', { timeout: 4000 });
  await page.waitForSelector('.cf-hud', { timeout: 10000 });
  await page.waitForFunction(() => window.__OF.cf().mode === 'play', null, { timeout: 15000 });
  await wait(page, 600);
}

async function nearAndUse(page, x, y, type) {
  await page.evaluate(([x, y]) => window.__OF.cfTeleport(x, y), [x, y]);
  await wait(page, 400);
  const s = await cf(page);
  if (type) check(`standing at (${x},${y}) offers: ${type}`, s.near === type, `near=${s.near}`);
  await page.keyboard.press('e');
}

try {
  const page = await newPage();
  // ---------------------------------------------------------------- the gate
  await page.goto(BASE + '?dev=1');
  await wait(page, 1200);
  await page.keyboard.press('Enter');
  await page.waitForSelector('.title-menu [data-id="carefree"]');
  await wait(page, 4500); // let the two of them arrive
  const hit = await page.evaluate(() => window.__OF.game.title.hit);
  await page.mouse.click(hit.bolt.x, hit.bolt.y);
  await wait(page, 300);
  const kind1 = await page.evaluate(() => window.__OF.game.title.reactor.last);
  check('title page: clicking Bolt plays a reaction', !!kind1 && await page.evaluate(() => window.__OF.game.title.reactor.active), kind1);
  await wait(page, 900);
  await page.screenshot({ path: `${OUT}/00-title-bolt-${kind1}.png` });
  await wait(page, 3200);
  await page.mouse.click(hit.luna.x, hit.luna.y);
  await wait(page, 1000);
  const kind2 = await page.evaluate(() => window.__OF.game.title.reactor.last);
  check('title page: clicking Luna plays a reaction', !!kind2, kind2);
  await page.screenshot({ path: `${OUT}/00-title-luna-${kind2}.png` });
  await page.evaluate(() => window.__OF.game.title.reactor.start('kiss'));
  await wait(page, 1900);
  await page.screenshot({ path: `${OUT}/00-title-kiss-faint.png` });
  await page.click('.title-menu [data-id="carefree"]');
  await page.waitForSelector('.cf-jig .jig-t');
  check('the only lock is the photo puzzle (no date question)', !(await page.$('.cf-date')) && (await page.textContent('.cf-head span')).includes('PHOTO LOCK'));
  await page.keyboard.press('Escape'); await wait(page, 500);
  check('backing out returns to the title', (await cf(page)).mode === 'title');
  await page.click('.title-menu [data-id="carefree"]');
  await page.waitForSelector('.cf-jig .jig-t');
  await passGate(page, '02');
  let s = await cf(page);
  check('photo puzzle solved → aboard the Carefree Ship', s.mode === 'play' && s.room === 'atrium', JSON.stringify({ mode: s.mode, room: s.room }));
  await wait(page, 1500);
  await page.screenshot({ path: `${OUT}/03-aboard.png` });
  await page.waitForFunction(() => { const c = window.__OF.cf(); return c.exhibits.every((n) => n >= 1) && c.boards.reduce((a, b) => a + b, 0) === 27; }, null, { timeout: 90000 });
  s = await cf(page);
  check('photo walls are hung with 1-3 photos each', s.exhibits.length >= 10 && s.exhibits.every((n) => n >= 1 && n <= 3), s.exhibits.join(','));

  // ---------------------------------------------------------------- movement
  const x0 = s.player.x;
  await page.keyboard.down('d'); await wait(page, 600); await page.keyboard.up('d');
  s = await cf(page);
  check('she can move around', s.player.x > x0 + 60, `${x0} → ${s.player.x}`);

  // ---------------------------------------------------------------- hall of fame
  await nearAndUse(page, 1600, 1000, 'exhibit');
  await page.waitForSelector('.viewer', { timeout: 4000 });
  await wait(page, 600);
  const cap = await page.textContent('.viewer .vw-cap');
  check('photo wall opens the photos with Bolt explaining them', cap.includes('Bolt'), cap.slice(0, 70));
  await page.screenshot({ path: `${OUT}/04-photo-wall.png` });
  await page.keyboard.press('Escape'); await wait(page, 600);

  // ---------------------------------------------------------------- every door is open
  await page.evaluate(() => window.__OF.cfTeleport(990, 360)); await wait(page, 500);
  s = await cf(page);
  check('no door asks for a puzzle', s.near !== 'door', `near=${s.near}`);
  await page.keyboard.down('a'); await wait(page, 1300); await page.keyboard.up('a');
  s = await cf(page);
  check('walk straight through the door into the Pixel Arcade', s.room === 'arcade', `room=${s.room}`);

  // ---------------------------------------------------------------- the four corner games
  const games = [['catcher', 460, 272, '.gm-canvas'], ['match', 3330, 272, '.pm-card'], ['whack', 270, 1872, '.wg-hole'], ['simon', 3330, 1872, '.bs-pad']];
  for (const [id, x, y, sel] of games) {
    await page.evaluate(([x, y]) => window.__OF.cfTeleport(x, y), [x, y]); await wait(page, 400);
    s = await cf(page);
    check(`${id}: the arcade cabinet offers a game`, s.near === 'game' && s.nearId === id, `near=${s.near} ${s.nearId}`);
    await page.keyboard.press('e');
    await page.waitForSelector(`.cf-game ${sel}`, { timeout: 4000 });
    if (id === 'match') { const cards = await page.$$('.pm-card'); await cards[0].click(); await cards[1].click(); }
    await wait(page, 1500);
    await page.screenshot({ path: `${OUT}/06-game-${id}.png` });
    await page.keyboard.press('Escape');
    await page.waitForSelector('.cf-overlay', { state: 'detached', timeout: 4000 });
    await wait(page, 300);
    check(`${id}: closing the game returns to the ship`, (await cf(page)).mode === 'play');
  }

  // ---------------------------------------------------------------- random events
  for (const id of ['meltdown', 'gravity', 'disco', 'meteors', 'bubbles', 'blackout', 'kitten']) {
    await page.evaluate(() => window.__OF.cfTeleport(1810, 1290)); await wait(page, 300);
    await page.evaluate((id) => window.__OF.cfEvent(id), id); await wait(page, 1400);
    s = await cf(page);
    check(`event "${id}" starts with a banner`, s.event === id && await page.isVisible('.cf-event'), `event=${s.event}`);
    await page.screenshot({ path: `${OUT}/07-event-${id}.png` });
    if (id === 'meltdown') {
      await nearAndUse(page, 1360, 2050, 'spot'); await wait(page, 500);
      check('calming the reactor ends the meltdown', (await cf(page)).event === null);
    } else if (id === 'kitten') {
      const k = await page.evaluate(() => { const w = window.__OF.game.carefree.world; return { x: w.kitten.x, y: w.kitten.y }; });
      await nearAndUse(page, Math.round(k.x), Math.round(k.y + 12), 'kitten'); await wait(page, 500);
      check('petting the space kitten ends the event', (await cf(page)).event === null);
    } else await page.evaluate(() => window.__OF.cfEndEvent());
    await wait(page, 300);
  }

  // ---------------------------------------------------------------- little things to do
  for (const [x, y, label] of [[3015, 1070, 'snack'], [2260, 1850, 'book'], [1360, 370, 'water']]) {
    await nearAndUse(page, x, y, 'spot'); await wait(page, 900);
    await page.screenshot({ path: `${OUT}/08-${label}.png` });
  }
  await page.keyboard.press('m');
  await page.waitForSelector('.cf-mapview canvas');
  await wait(page, 300);
  await page.screenshot({ path: `${OUT}/09-map.png` });
  await page.keyboard.press('m');
  await page.waitForSelector('.cf-overlay', { state: 'detached' });
  await wait(page, 400);
  check('M opens and closes the ship directory', (await cf(page)).mode === 'play');

  // ---------------------------------------------------------------- Hall of Fame: every memory
  s = await cf(page);
  check('Hall of Fame: a board for all 13 memories, every photo on it', s.boards.length === 13 && s.boards.reduce((a, b) => a + b, 0) === 27, s.boards.join(','));
  await page.evaluate(() => window.__OF.cfTeleport(1810, 2850)); await wait(page, 1200);
  await page.screenshot({ path: `${OUT}/20-hall-of-fame.png` });
  await nearAndUse(page, 1242, 2800, 'board');
  await page.waitForSelector('.viewer', { timeout: 4000 }); await wait(page, 500);
  check('a memory board opens all its photos with Bolt explaining', (await page.textContent('.viewer .vw-cap')).includes('Memory 1') && (await page.textContent('.viewer .vw-pos')).trim() === '1 / 2');
  await page.screenshot({ path: `${OUT}/21-board-viewer.png` });
  await page.keyboard.press('Escape'); await wait(page, 500);

  // ---------------------------------------------------------------- new activities
  const act = async (x, y, label, after = 900) => { await nearAndUse(page, x, y, 'spot'); await wait(page, after); await page.screenshot({ path: `${OUT}/22-${label}.png` }); };
  await act(490, 2925, 'hamsters-feed', 1500);
  await act(330, 2925, 'hamsters-pet');
  await nearAndUse(page, 3160, 2910, 'spot'); await page.waitForSelector('.viewer'); await wait(page, 4200);
  check('Holo Cinema plays our photos as a movie (autoplay)', (await page.textContent('.viewer .vw-pos')).trim().startsWith('2 /'));
  await page.screenshot({ path: `${OUT}/22-cinema.png` });
  await page.keyboard.press('Escape'); await wait(page, 500);
  await page.evaluate(() => window.__OF.cfTeleport(3160, 2860)); await wait(page, 900);
  await page.screenshot({ path: `${OUT}/22-cinema-room.png` });
  await nearAndUse(page, 2385, 1075, 'spot'); await page.waitForSelector('.cf-polaroid img', { timeout: 5000 }); await wait(page, 400);
  check('photo booth takes a polaroid of Luna & Bolt', await page.$('.cf-polaroid a, .cf-row a[download]'));
  await page.screenshot({ path: `${OUT}/22-photo-booth.png` });
  await page.click('.cf-ok'); await wait(page, 500);
  const f0 = (await cf(page)).flowers;
  await act(1210, 370, 'seed');
  check('planting a seed grows a flower (and remembers it)', (await cf(page)).flowers === f0 + 1);
  await nearAndUse(page, 2410, 2050, 'spot'); await page.waitForSelector('.cf-diary textarea');
  await page.fill('.cf-diary textarea', 'Dear diary: today we explored the whole ship.');
  await page.click('.cf-save'); await wait(page, 300);
  check('the diary saves a page', (await page.textContent('.cf-notes')).includes('explored the whole ship'));
  await page.screenshot({ path: `${OUT}/22-diary.png` });
  await page.keyboard.press('Escape'); await wait(page, 500);
  for (const [x, y, l] of [[580, 272, 'claw'], [2260, 262, 'telescope'], [1400, 1250, 'fountain'], [3185, 1250, 'cook'], [3295, 1040, 'fortune'], [595, 1065, 'pillow'], [500, 2000, 'blow-bubbles'], [3170, 1950, 'dance'], [3095, 280, 'cuddle'], [3377, 2840, 'popcorn']]) await act(x, y, l, 1300);
  check('all the new activities ran without errors', errors.length === 0, errors.slice(0, 2).join(' | '));
  // hide & seek (first make sure no random event is running — Bolt won't play during one)
  await page.evaluate(() => { const c = window.__OF.game.carefree; c.endEvent(false); c.eventIn = 999; });
  await wait(page, 300);
  await nearAndUse(page, 2180, 1180, 'spot'); await wait(page, 2700);
  s = await cf(page);
  check('hide & seek: Bolt hides far away', s.event === 'hideseek' && Math.hypot(s.bolt.x - s.player.x, s.bolt.y - s.player.y) > 400, `event=${s.event}`);
  await page.screenshot({ path: `${OUT}/23-hideseek.png` });
  await page.evaluate(([x, y]) => { const w = window.__OF.game.carefree.world; w.player.x = x; w.player.y = y; }, [s.bolt.x - 50, s.bolt.y]);
  await wait(page, 600);
  check('hide & seek: walking up to Bolt finds him', (await cf(page)).event === null);
  await wait(page, 700);
  await page.screenshot({ path: `${OUT}/23-found.png` });
  // click reactions on the ship
  await page.evaluate(() => window.__OF.cfTeleport(1810, 1290)); await wait(page, 900);
  s = await cf(page);
  await page.mouse.click(s.bolt.sx, s.bolt.sy);
  await wait(page, 200);
  const dbg = await page.evaluate(([x, y]) => { const g = window.__OF.game, w = g.carefree.world; return { mode: g.mode, cfmode: g.carefree.mode, who: w.robotAtScreen(x, y), top: document.elementFromPoint(x, y)?.className, reacting: w.reactor.active }; }, [s.bolt.sx, s.bolt.sy]);
  check('clicking Bolt on the ship plays a reaction', (await cf(page)).reacting, JSON.stringify(dbg));
  await page.evaluate(() => window.__OF.game.carefree.world.react('kiss')); await wait(page, 1900);
  await page.screenshot({ path: `${OUT}/24-ship-kiss-faint.png` });
  await wait(page, 2200);

  // Bolt + Luna banter bubbles (and they don't overlap the prompt)
  await page.evaluate(() => window.__OF.cfTeleport(1810, 1290)); await wait(page, 300);
  await page.evaluate(() => window.__OF.game.carefree.say([['bolt', 'Testing a long speech bubble line to see that nothing overlaps here.', 'happy']]));
  await wait(page, 600);
  await page.screenshot({ path: `${OUT}/10-banter.png` });

  // ---------------------------------------------------------------- leave
  await page.keyboard.press('Escape');
  await page.waitForSelector('.cf-overlay [data-a="leave"]');
  await page.click('.cf-overlay [data-a="leave"]');
  await wait(page, 1200);
  check('Leave the Carefree Ship returns to the title', (await page.evaluate(() => window.__OF.state().mode)) === 'title' && !(await page.$('.cf-hud')));

  // ---------------------------------------------------------------- second visit: gate is required again, doors remembered
  await page.keyboard.press('Enter');
  await page.waitForSelector('.title-menu [data-id="carefree"]');
  await wait(page, 600);
  await page.click('.title-menu [data-id="carefree"]');
  check('the photo lock is required on every visit', !!(await page.waitForSelector('.cf-jig .jig-t', { timeout: 4000 })));
  await passGate(page);
  s = await cf(page);
  check('aboard again after the second photo puzzle', s.mode === 'play');

  // ---------------------------------------------------------------- story ship banter
  await page.keyboard.press('Escape');
  await page.click('.cf-overlay [data-a="leave"]'); await wait(page, 800);
  await page.evaluate(() => { window.__OF.start(1); }); await wait(page, 600); // don't await the level promise
  for (let i = 0; i < 20 && (await page.evaluate(() => window.__OF.state().mode)) !== 'play'; i++) {
    if (await page.$('.mission-intro .mi-go')) await page.click('.mission-intro .mi-go', { force: true });
    if (await page.$('.dlg')) await page.keyboard.press('e');
    await wait(page, 400);
  }
  await page.evaluate(() => window.__OF.game.banter()); await wait(page, 300);
  const said = await page.evaluate(() => !!window.__OF.game.world.bolt.say || !!window.__OF.game.world.player.say);
  check('Luna and Bolt chat on the story ship too', said);
  await wait(page, 2600);
  await page.screenshot({ path: `${OUT}/11-story-banter.png` });

  // ---------------------------------------------------------------- phone
  const phone = await newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  await phone.goto(BASE + '?dev=1'); await wait(phone, 1200);
  await phone.keyboard.press('Enter');
  await phone.waitForSelector('.title-menu [data-id="carefree"]');
  await phone.click('.title-menu [data-id="carefree"]');
  await phone.waitForSelector('.cf-jig .jig-t');
  await wait(phone, 600); // let the panel finish fading in
  await phone.screenshot({ path: `${OUT}/12-phone-gate.png` });
  const fits = await phone.evaluate(() => document.querySelector('.cf-panel').getBoundingClientRect().right <= innerWidth);
  check('phone: the gate fits the screen', fits);
  await passGate(phone, '13-phone');
  await phone.screenshot({ path: `${OUT}/14-phone-ship.png` });
  check('phone: touch USE button shown', await phone.isVisible('.cf-use'));
} catch (e) {
  check('carefree run without exceptions', false, e.message.split('\n')[0]);
}
check('no console errors or missing files', errors.length === 0, errors.slice(0, 5).join(' | '));
await browser.close();
server.close();
const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} checks passed. Screenshots: ${OUT}`);
process.exit(passed === results.length ? 0 : 1);
