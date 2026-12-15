// Full end-to-end playthrough of the production build in a real browser (Edge/Chrome via Playwright).
//   npm run build && npm run test:e2e            (defaults: hard, screenshots in test-results/e2e)
//   node tests/e2e/run.mjs --out some/dir [--channel chrome]
// Developer test mode (?dev=1) is used only to teleport next to consoles, to give the bot a
// shield it can't earn by dodging, and to call each puzzle's debugSolve() — which drives the
// puzzle's own UI to a solved state. Everything else (title, mission cards, consoles opened
// with E, results, photo reveals, archive, finale scenes, letter) is the real flow.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { mkdirSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
const DIFF = 'hard'; // the journey is always played on Hard
const OUT = args.out || 'test-results/e2e';
const DIST = resolve('dist');
mkdirSync(OUT, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.json': 'application/json' };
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

const results = [];
const errors = [];
const check = (name, ok, detail = '') => { results.push({ name, ok: !!ok, detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`); };

const browser = await chromium.launch({ channel: args.channel || 'msedge' });
let current = null;
async function newPage(opts = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, ...opts });
  current = page;
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('response', (r) => { if (r.status() >= 400 && !r.url().includes('fonts.g')) errors.push(`${r.status()} ${r.url()}`); });
  return page;
}
const wait = (page, ms) => page.waitForTimeout(ms);
const state = (page) => page.evaluate(() => window.__OF.state());

async function advanceDialogue(page, max = 14) {
  for (let i = 0; i < max; i++) {
    if (!(await page.$('.dlg'))) { await wait(page, 250); if (!(await page.$('.dlg'))) return; }
    await page.keyboard.press('e');
    await wait(page, 260);
  }
}
/** the cinematic mission title card that opens every mission */
async function passMissionCard(page, label) {
  const card = await page.waitForSelector('.mission-intro .mi-go', { timeout: 8000 }).catch(() => null);
  if (!card) return false;
  await wait(page, 2600); // let the title animation play
  if (label) await page.screenshot({ path: `${OUT}/card-${label}.png` });
  await page.click('.mission-intro .mi-go', { force: true });
  await wait(page, 500);
  return true;
}

async function playMission(page, label) {
  await page.evaluate(() => window.__OF.shield(30));
  const key = await page.evaluate(() => window.__OF.toStation());
  await wait(page, 400);
  await page.keyboard.press('e');
  await page.waitForSelector('.mp-overlay', { timeout: 8000 });
  await wait(page, 1300);
  await page.screenshot({ path: `${OUT}/mission-${label}.png` });
  await page.evaluate(() => window.__OF.solve());
  await page.waitForSelector('.mp-result.ok', { timeout: 30000 });
  await page.waitForSelector('.mp-overlay', { state: 'detached', timeout: 8000 });
  return key;
}

async function collectRewards(page, label) {
  await advanceDialogue(page);
  await page.waitForSelector('.results .menu-btn', { timeout: 10000 });
  await page.screenshot({ path: `${OUT}/results-${label}.png` });
  await page.click('.results .menu-btn');
  // a mission can restore several memories: reveal each one in turn
  let all = true, n = 0;
  for (; n < 5; n++) {
    const rv = await page.waitForSelector('.mreveal', { timeout: n ? 3000 : 10000 }).catch(() => null);
    if (!rv) break;
    await wait(page, 1200);
    await page.screenshot({ path: `${OUT}/reveal-${label}-${n}.png` });
    await page.mouse.click(640, 400);
    await page.waitForSelector('.memory .mem-done', { timeout: 12000 });
    await wait(page, 700);
    await page.screenshot({ path: `${OUT}/memory-${label}-${n}.png` });
    all = all && !!(await page.$('.memory .mem-main img'));
    await page.click('.memory .mem-done');
    await wait(page, 700);
  }
  return all && n > 0 ? n : 0;
}
const MEM_AFTER = [1, 2, 3, 4, 6, 7, 8, 11, 13]; // memories restored after each mission

try {
  // ------------------------------------------------------------ fresh start through the real menus
  const page = await newPage();
  await page.goto(BASE + '?dev=1');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await wait(page, 2500);
  await page.screenshot({ path: `${OUT}/00-title-opening.png` });
  check('title screen shows ECHOES OF US', (await page.textContent('.title-main')).replace(/\s+/g, ' ').trim() === 'ECHOES OF US');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.title-menu [data-id="new"]');
  const labels = await page.$$eval('.title-menu .menu-btn', (b) => b.map((x) => x.textContent.trim().toUpperCase()));
  check('main menu: START JOURNEY / MEMORY ARCHIVE / SETTINGS / CREDITS', ['START JOURNEY', 'MEMORY ARCHIVE', 'SETTINGS', 'CREDITS'].every((l) => labels.includes(l)), labels.join(', '));
  await wait(page, 1500);
  await page.screenshot({ path: `${OUT}/00-title.png` });
  await page.click('.title-menu [data-id="new"]');
  for (let i = 0; i < 8; i++) { await page.mouse.click(640, 120); await wait(page, 120); }
  await page.click('.tx-go');
  await page.click('.chars .menu-btn');
  check('mission 00 opens with its title card', await passMissionCard(page, 'L0'));
  await page.waitForSelector('.dlg', { timeout: 20000 });
  await page.screenshot({ path: `${OUT}/01-awakening.png` });
  // keep advancing until the opening scene hands control to the player
  for (let i = 0; i < 30 && (await state(page)).mode !== 'play'; i++) {
    if (await page.$('.dlg')) await page.keyboard.press('e');
    await wait(page, 350);
  }
  let s = await state(page);
  check('awakening leads into play on the Observation Deck', s.mode === 'play' && s.level === 0 && s.room === 'observation', JSON.stringify({ mode: s.mode, level: s.level, room: s.room }));
  check(`difficulty saved as ${DIFF}`, s.difficulty === DIFF);

  // movement + collision
  const before = s.player;
  await page.keyboard.down('a'); await wait(page, 600); await page.keyboard.up('a');
  await page.keyboard.down('s'); await wait(page, 400); await page.keyboard.up('s');
  s = await state(page);
  check('keyboard movement moves the player', Math.hypot(s.player.x - before.x, s.player.y - before.y) > 60, JSON.stringify(s.player));
  await page.keyboard.down('a'); await wait(page, 3000); await page.keyboard.up('a');
  s = await state(page);
  check('walls stop the player (Observation Deck west wall)', s.player.x >= 860 + 14, `x=${s.player.x.toFixed(1)}`);

  // map + pause + settings
  await page.keyboard.press('m'); await wait(page, 400);
  check('M opens the ship map', await page.$('.mapview'));
  await page.screenshot({ path: `${OUT}/02-map.png` });
  await page.keyboard.press('m'); await wait(page, 400);
  await page.keyboard.press('Escape'); await wait(page, 400);
  check('Esc opens the pause menu', await page.$('.pause'));
  await page.click('.pause [data-a="settings"]'); await wait(page, 400);
  await page.click('.settings input[data-k="musicOn"]'); await wait(page, 200);
  s = await state(page);
  check('music can be muted independently of sound effects', s.settings.musicOn === false && s.settings.sfxOn === true);
  await page.click('.settings input[data-k="musicOn"]');
  await page.click('.set-done'); await wait(page, 400);

  // abort a mission -> no reward
  await page.evaluate(() => window.__OF.toStation()); await wait(page, 300);
  await page.keyboard.press('e');
  await page.waitForSelector('.mp-overlay'); await wait(page, 1000);
  await page.keyboard.press('Escape'); await wait(page, 300);
  await page.click('.mp-pause [data-act="abort"]'); await wait(page, 600);
  s = await state(page);
  check('aborting a mission unlocks nothing', s.memories.length === 0 && s.mode === 'play');

  // ------------------------------------------------------------ missions 0..6
  for (let lv = 0; lv <= 6; lv++) {
    s = await state(page);
    if (lv === 2) {
      // companion finds a hidden keepsake in the Command Center
      await page.evaluate(() => window.__OF.teleport(1300, 880)); await wait(page, 5000);
      s = await state(page);
      const k = s.revealed.find((r) => r.id === 'k-cmd');
      check('companion sniffs out a hidden keepsake', !!k, JSON.stringify(s.revealed));
      if (k) {
        await page.evaluate(([x, y]) => window.__OF.teleport(x, y), [k.x, k.y + 26]); await wait(page, 500);
        await page.keyboard.press('e'); await wait(page, 600);
        s = await state(page);
        check('…and she can pick it up', s.keepsakes.includes('k-cmd'), s.keepsakes.join(','));
      }
      // the in-world Memory Archive terminal
      await page.evaluate(() => window.__OF.teleport(1800, 660)); await wait(page, 500);
      await page.keyboard.press('e'); await wait(page, 900);
      check('the Memory Archive terminal opens the archive room', await page.$('.arcroom'));
      await page.screenshot({ path: `${OUT}/archive-early.png` });
      await page.keyboard.press('Escape'); await wait(page, 500);
    }
    if (lv === 3 || lv === 6) {
      s = await state(page);
      const first = s.collectibles[0];
      await page.evaluate(([x, y]) => window.__OF.teleport(x, y), [first.x, first.y + (lv === 3 ? 34 : 28)]);
      await wait(page, 500);
      await page.keyboard.press('e');
      await page.waitForSelector('.readout', { timeout: 5000 }).catch(() => {});
      check(`mission ${lv}: reading a ${lv === 3 ? 'clue terminal' : 'piece of evidence'} shows it`, await page.$('.readout'));
      await page.keyboard.press('Escape'); await wait(page, 300);
      await page.evaluate(() => window.__OF.collectAll());
    }
    if (lv === 4) {
      await page.evaluate(() => window.__OF.damage(500));
      await page.waitForSelector('.failure', { timeout: 5000 }).catch(() => {});
      check('energy at 0 triggers SYSTEM FAILURE', await page.$('.failure'));
      await page.click('.failure .menu-btn'); await wait(page, 900);
      await advanceDialogue(page);
      s = await state(page);
      check('reboot restarts the same mission with full energy', s.level === 4 && s.energy === 100, JSON.stringify({ level: s.level, energy: s.energy }));
    }
    const key = await playMission(page, `L${lv}`);
    const photo = await collectRewards(page, `L${lv}`);
    check(`mission ${lv} (${key}) → ${photo} memor${photo > 1 ? 'ies' : 'y'} with photographs`, photo === MEM_AFTER[lv] - (MEM_AFTER[lv - 1] || 0), `revealed=${photo}`);
    check(`mission ${lv + 1} opens with its title card`, await passMissionCard(page, `L${lv + 1}`));
    await advanceDialogue(page);
    s = await state(page);
    check(`progression to mission ${lv + 1}`, s.memories.length === MEM_AFTER[lv] && s.level === lv + 1, `memories=${s.memories.length} level=${s.level}`);
    await page.screenshot({ path: `${OUT}/world-L${lv + 1}.png` });
    if (lv === 2) {
      await page.reload(); await wait(page, 1500);
      await page.keyboard.press('Enter');
      await page.waitForSelector('.title-menu [data-id="continue"]');
      await page.click('.title-menu [data-id="continue"]');
      await passMissionCard(page);
      await wait(page, 600);
      s = await state(page);
      check('CONTINUE JOURNEY restores progress after a reload', s.level === 3 && s.memories.length === 3 && s.keepsakes.includes('k-cmd'), `level=${s.level} memories=${s.memories.length}`);
      await advanceDialogue(page);
    }
  }

  // ------------------------------------------------------------ mission 7: four stages
  s = await state(page);
  check(`drones guard the Memory Core (${DIFF})`, s.drones > 0, `drones=${s.drones}`);
  for (let st = 0; st < 4; st++) {
    await playMission(page, `L7-stage${st + 1}`);
    if (st < 3) { await wait(page, 600); s = await state(page); check(`mission 7 stage ${st + 1} → stage ${st + 2}`, s.stage === st + 1 && s.level === 7); }
  }
  check('mission 7 restores 3 memories', (await collectRewards(page, 'L7')) === 3);
  check('mission 08 opens with its title card', await passMissionCard(page, 'L8'));
  await advanceDialogue(page);
  s = await state(page);
  check('11 memories before the final mission', s.memories.length === 11 && s.level === 8, `memories=${s.memories.length}`);

  // archive room with a multi-photo memory + fullscreen viewer
  await page.keyboard.press('Tab'); await wait(page, 700);
  const unlockedPanels = await page.$$eval('.arcroom .ar-panel:not(.locked)', (n) => n.length);
  const lockedPanels = await page.$$eval('.arcroom .ar-panel.locked', (n) => n.length);
  check('Memory Archive: 11 unlocked, 2 locked silhouettes', unlockedPanels === 11 && lockedPanels === 2, `${unlockedPanels}/${lockedPanels}`);
  await page.click('.arcroom [data-tab="gal"]'); await wait(page, 300);
  check('"Through My Eyes" gallery is locked until the journey ends', await page.$('.arcroom .gal-locked'));
  await page.click('.arcroom [data-tab="mem"]'); await wait(page, 300);
  await page.screenshot({ path: `${OUT}/archive.png` });
  await page.click('.arcroom .ar-panel[data-i="0"]', { force: true }); await wait(page, 700);
  const thumbs = await page.$$eval('.memory .mem-thumbs .holo-photo', (n) => n.length);
  check('memory 1 has a carousel of 2 photographs', thumbs === 2, `thumbs=${thumbs}`);
  await page.click('.memory .mem-next'); await wait(page, 400);
  check('carousel arrow moves to the next photo', (await page.textContent('.memory .mem-pos')).trim() === '2 / 2');
  await page.click('.memory .mem-prev'); await wait(page, 400);
  await page.click('.memory .mem-open'); await wait(page, 600);
  await page.keyboard.press('ArrowRight'); await wait(page, 500);
  const pos = await page.textContent('.viewer .vw-pos');
  await page.screenshot({ path: `${OUT}/viewer.png` });
  check('fullscreen photo viewer navigates between photos', pos.trim() === '2 / 2', pos);
  await page.keyboard.press('Escape'); await wait(page, 400);
  await page.click('.memory .mem-done'); await wait(page, 500);
  await page.click('.arcroom .ar-close'); await wait(page, 500);

  // ------------------------------------------------------------ mission 8 + the ending
  await playMission(page, 'L8');
  await collectRewards(page, 'L8');
  await page.waitForSelector('.scene-caption', { timeout: 10000 });
  await wait(page, 3000);
  await page.screenshot({ path: `${OUT}/scene1-reboot.png` });
  await wait(page, 6000);
  await page.screenshot({ path: `${OUT}/scene2-reunion.png` });
  await page.waitForSelector('.finale', { timeout: 20000 });
  await wait(page, 4500);
  await page.screenshot({ path: `${OUT}/scene3-memories.png` });
  await page.click('.fin-skip');
  await page.waitForSelector('.fin-bday', { timeout: 10000 });
  await wait(page, 2500);
  await page.click('.fin-skip').catch(() => {});
  await wait(page, 800);
  await page.screenshot({ path: `${OUT}/scene4-birthday.png` });
  await page.click('.fin-skip').catch(() => {});
  await page.waitForSelector('.fin-more', { timeout: 15000 });
  await page.screenshot({ path: `${OUT}/scene5-envelope.png` });
  check('scene 5 offers ONE MORE MEMORY?', (await page.textContent('.fin-more')).trim() === 'ONE MORE MEMORY?');
  await page.click('.fin-more');
  await page.waitForSelector('.fin-letter', { timeout: 8000 });
  await wait(page, 400);
  await page.keyboard.press(' '); await wait(page, 300); // Space skips the typing
  await page.waitForSelector('.fin-next:not(.hidden)', { timeout: 20000 });
  await page.screenshot({ path: `${OUT}/scene5-letter.png` });
  await page.click('.fin-next');
  await page.waitForSelector('.fin-end', { timeout: 8000 });
  await wait(page, 1500);
  await page.screenshot({ path: `${OUT}/scene6-ending.png` });
  const endBtns = await page.$$eval('.fin-end .menu-btn', (b) => b.map((x) => x.textContent.trim().toUpperCase()));
  check('ending buttons: REVISIT OUR MEMORIES / EXPLORE AGAIN / MAIN MENU', endBtns.join('|') === 'REVISIT OUR MEMORIES|EXPLORE AGAIN|MAIN MENU', endBtns.join('|'));
  s = await state(page);
  check('all 13 memories restored and the journey finished', s.finished === true && s.memories.length === 13, `memories=${s.memories.length}`);
  await page.click('.fin-end [data-a="archive"]'); await wait(page, 800);
  await page.click('.arcroom [data-tab="gal"]'); await wait(page, 1200);
  const galCount = await page.$$eval('.arcroom .gal-item', (n) => n.length);
  check('"Through My Eyes" gallery opens after the ending with all her photos', galCount === 9, `items=${galCount}`);
  await page.screenshot({ path: `${OUT}/gallery.png` });
  await page.click('.arcroom .gal-item .holo-photo', { force: true }); await wait(page, 600);
  check('gallery photo opens in the viewer', (await page.textContent('.viewer .vw-pos')).trim() === '1 / 9');
  await page.screenshot({ path: `${OUT}/gallery-viewer.png` });
  await page.keyboard.press('Escape'); await wait(page, 400);
  await page.click('.arcroom .ar-close'); await wait(page, 600);
  await page.click('.fin-end [data-a="ship"]'); await wait(page, 1500);
  s = await state(page);
  check('EXPLORE AGAIN returns to the restored ship', s.mode === 'play' && s.level === 8);
  await page.keyboard.press('Escape'); await wait(page, 400);
  await page.click('.pause [data-a="menu"]'); await wait(page, 1200);
  check('returns to the main menu', (await state(page)).mode === 'title');
  await page.close();

  // ------------------------------------------------------------ mobile + difficulty mechanics
  const phone = await newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await phone.goto(BASE + '?dev=1');
  await phone.evaluate(() => localStorage.clear());
  await phone.reload(); await wait(phone, 1500);
  await phone.tap('.title-screen'); await phone.waitForSelector('.title-menu [data-id="levels"]');
  await phone.screenshot({ path: `${OUT}/mobile-title.png` });
  await phone.tap('.title-menu [data-id="levels"]'); await phone.tap('[data-l="1"]');
  await passMissionCard(phone, 'mobile');
  await advanceDialogue(phone);
  check('mobile: touch controls visible', await phone.isVisible('.tbtn-use'));
  const p0 = (await state(phone)).player;
  const cdp = await phone.context().newCDPSession(phone);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 100, y: 500 }] });
  for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 100 + i * 5, y: 500 + i * 5 }] }); await wait(phone, 30); }
  await wait(phone, 700);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const p1 = (await state(phone)).player;
  check('mobile: virtual joystick moves the player', Math.hypot(p1.x - p0.x, p1.y - p0.y) > 40, `${JSON.stringify(p0)} → ${JSON.stringify(p1)}`);
  await phone.evaluate(() => window.__OF.toStation()); await wait(phone, 400);
  await phone.tap('.tbtn-use', { force: true });
  await phone.waitForSelector('.mp-overlay', { timeout: 6000 }).catch(() => {});
  await wait(phone, 1300);
  check('mobile: USE button opens the console', await phone.$('.mp-overlay'));
  await phone.screenshot({ path: `${OUT}/mobile-mission.png` });
  await phone.close();

  const droneCount = {};
  for (const d of ['normal', 'insane']) {
    const pg = await newPage();
    await pg.goto(BASE + '?dev=1');
    await pg.evaluate((dd) => { localStorage.clear(); localStorage.setItem('operation-forever-save-v1', JSON.stringify({ v: 1, started: true, difficulty: dd, level: 3, completed: {}, memories: [0, 1, 2], achievements: {}, stats: {}, levelState: {}, settings: {} })); }, d);
    await pg.reload(); await wait(pg, 1500);
    await pg.keyboard.press('Enter'); await pg.click('.title-menu [data-id="continue"]');
    await passMissionCard(pg); await wait(pg, 800); await advanceDialogue(pg);
    const st = await state(pg);
    droneCount[d] = st.drones;
    await pg.evaluate(() => window.__OF.toStation()); await wait(pg, 300);
    await pg.keyboard.press('e'); await pg.waitForSelector('.mp-overlay'); await wait(pg, 1200);
    const hintDisabled = await pg.$eval('.mp-hint', (b) => b.disabled);
    check(`${d}: hints ${d === 'insane' ? 'disabled' : 'available'}`, d === 'insane' ? hintDisabled : !hintDisabled);
    await pg.close();
  }
  check('higher difficulty spawns more drones', droneCount.normal < droneCount.insane, `${droneCount.normal} vs ${droneCount.insane}`);
} catch (e) {
  check('playthrough ran without exceptions', false, e.message.split('\n')[0]);
  try {
    await current?.screenshot({ path: `${OUT}/_failure.png` });
    console.log('state at failure:', JSON.stringify(await current.evaluate(() => window.__OF?.state())));
  } catch { /* page gone */ }
} finally {
  const real = errors.filter((e) => !/favicon/.test(e));
  check('no console errors or missing files', real.length === 0, real.slice(0, 8).join(' | '));
  await browser.close();
  server.close();
  const failed = results.filter((r) => !r.ok);
  console.log(`\n${results.length - failed.length}/${results.length} checks passed. Screenshots: ${OUT}`);
  process.exitCode = failed.length ? 1 : 0;
}
