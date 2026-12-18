import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDMY, checkDate, shuffledTiles, swapTiles, tilesSolved, pressLight, scrambleLights, lightsSolved, makeDials, turnDial, dialsSolved } from '../../src/carefree/logic.js';
import { BANTER } from '../../src/banter.js';
import { HALLS, DOORS, ROOMS, GAMES, EXHIBITS, WALK, PROPS, SPAWN, WORLD } from '../../src/carefree/layout.js';
import * as SHIP from '../../src/world/shipMap.js';
import { makeCollider } from '../../src/world/collision.js';
import { hangPhotos } from '../../src/carefree/content.js';

test('gate date: DD/MM/YYYY answer, typed as day / month / year', () => {
  assert.deepEqual(parseDMY('08/09/2026'), { d: 8, m: 9, y: 2026 });
  assert.ok(checkDate('08', '09', '2026', '08/09/2026'));
  assert.ok(checkDate('8', '9', '2026', '08/09/2026'));
  assert.ok(checkDate('8', '9', '26', '08/09/2026'), 'two-digit year');
  assert.ok(!checkDate('09', '08', '2026', '08/09/2026'), 'day and month are not interchangeable');
  assert.ok(!checkDate('08', '09', '2025', '08/09/2026'));
  assert.ok(!checkDate('', '', '', '08/09/2026'));
});

test('4x4 photo puzzle: shuffled, swappable, solvable', () => {
  for (let k = 0; k < 50; k++) {
    let t = shuffledTiles(16);
    assert.equal(new Set(t).size, 16);
    assert.ok(!tilesSolved(t));
    // selection-sort with swaps always solves it
    for (let i = 0; i < 16; i++) if (t[i] !== i) t = swapTiles(t, i, t.indexOf(i));
    assert.ok(tilesSolved(t));
  }
});

test('lights-out is always scrambled and always solvable', () => {
  for (let k = 0; k < 50; k++) {
    const g = scrambleLights(3, 3);
    assert.ok(!lightsSolved(g));
    let found = false;
    for (let mask = 0; mask < 512 && !found; mask++) {
      let h = g;
      for (let i = 0; i < 9; i++) if (mask & (1 << i)) h = pressLight(h, i);
      found = lightsSolved(h);
    }
    assert.ok(found);
  }
});

test('dials start unsolved and can be turned to the target', () => {
  let d = makeDials(3, 6);
  assert.ok(!dialsSolved(d));
  for (let i = 0; i < 3; i++) while (d.cur[i] !== d.target[i]) d = turnDial(d, i);
  assert.ok(dialsSolved(d));
});

test('more than 25 robot conversations, each with both voices or a Bolt line', () => {
  assert.ok(BANTER.length > 25, `only ${BANTER.length}`);
  for (const conv of BANTER) {
    assert.ok(conv.length >= 2);
    for (const [who, text] of conv) { assert.ok(['luna', 'bolt'].includes(who)); assert.ok(text.length >= 1); }
  }
});

test('the Carefree Ship is bigger than the story ship', () => {
  assert.ok(WORLD.w * WORLD.h > SHIP.WORLD.w * SHIP.WORLD.h * 1.5);
  assert.ok(ROOMS.length > SHIP.ROOMS.length);
});

test('Carefree Ship: every room is reachable and no door is locked', () => {
  const col = makeCollider(() => 1, { WALK, PROPS, DOORS });
  assert.ok(col.walkable(SPAWN.x, SPAWN.y), 'spawn is walkable');
  // flood fill over a coarse grid
  const step = 20, seen = new Set(), q = [[SPAWN.x, SPAWN.y]];
  const key = (x, y) => `${Math.round(x / step)},${Math.round(y / step)}`;
  while (q.length) {
    const [x, y] = q.pop();
    for (const [dx, dy] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
      const nx = x + dx, ny = y + dy, k = key(nx, ny);
      if (seen.has(k) || !col.walkable(nx, ny, 15)) continue;
      seen.add(k); q.push([nx, ny]);
    }
  }
  for (const r of ROOMS) {
    const inside = [...seen].some((k) => { const [gx, gy] = k.split(',').map((v) => v * step); return gx > r.x && gx < r.x + r.w && gy > r.y && gy < r.y + r.h; });
    assert.ok(inside, `${r.name} unreachable`);
  }
  // the play spot in front of each arcade cabinet is reachable
  for (const g of GAMES) assert.ok(col.walkable(g.x + 30, g.y + 108), `${g.name} play spot blocked`);
  assert.equal(HALLS.filter((h) => h.lock).length, 0, 'every door is open — the photo puzzle is the only lock');
});

test('photo walls get 1-3 photos each, never the same photo twice', () => {
  const pool = Array.from({ length: 40 }, (_, i) => ({ src: `p${i}.jpg` }));
  const hung = hangPhotos(EXHIBITS, pool);
  const all = hung.flatMap((e) => e.photos.map((p) => p.src));
  assert.equal(new Set(all).size, all.length);
  for (const e of hung) assert.ok(e.photos.length >= 1 && e.photos.length <= 3);
});

import { BOARDS, SPOTS } from '../../src/carefree/layout.js';
import { REACTIONS, ON_BOLT, ON_LUNA, Reactor } from '../../src/entities/reactions.js';

test('Hall of Fame has a board for every one of the 13 memories', () => {
  assert.deepEqual(BOARDS.map((b) => b.memory), Array.from({ length: 13 }, (_, i) => i));
  const fame = ROOMS.find((r) => r.id === 'fame');
  for (const b of BOARDS) assert.ok(b.x > fame.x && b.x < fame.x + fame.w && b.y > fame.y && b.y < fame.y + fame.h);
});

test('every activity spot can be reached and used (a walkable point inside its radius)', () => {
  const col = makeCollider(() => 1, { WALK, PROPS, DOORS });
  assert.ok(SPOTS.length >= 25, `only ${SPOTS.length} spots`);
  for (const s of SPOTS) {
    let ok = false;
    for (let a = 0; a < 16 && !ok; a++) for (const d of [0, s.r * 0.4, s.r * 0.75]) {
      const x = s.x + Math.cos(a / 16 * Math.PI * 2) * d, y = s.y + Math.sin(a / 16 * Math.PI * 2) * d;
      if (col.walkable(x, y, 15)) { ok = true; break; }
    }
    assert.ok(ok, `${s.id} spot is unreachable`);
  }
});

test('click reactions: every reaction finishes and returns poses', () => {
  for (const k of [...new Set([...ON_BOLT, ...ON_LUNA])]) assert.ok(REACTIONS[k], k);
  const said = [], fx = [];
  const r = new Reactor({ say: (w, t) => said.push(t), fx: (k) => fx.push(k) });
  for (const k of Object.keys(REACTIONS)) {
    r.start(k);
    for (let t = 0; t < 6; t += 0.05) { r.update(0.05); const p = r.pose(70, 1); assert.ok(p.luna && p.bolt); }
    assert.ok(!r.active, `${k} never ends`);
  }
  assert.ok(said.length > 15 && fx.length > 10);
});
