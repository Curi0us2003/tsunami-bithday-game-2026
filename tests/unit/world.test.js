// Ship layout sanity: every level is completable with the doors that are open at that level,
// drone patrols never clip walls, and locked areas really are locked.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DOORS, STATIONS, CLUE_SPOTS, EVIDENCE_SPOTS, DRONE_ROUTES, ROOMS, KEEPSAKES, ARCHIVE_TERMINAL, roomAt } from '../../src/world/shipMap.js';
import { makeCollider } from '../../src/world/collision.js';
import { LEVELS } from '../../src/levels.js';

const R = 15;
const colliderFor = (level) => makeCollider((id) => (DOORS.find((d) => d.id === id).unlock <= level ? 1 : 0));

function reachable(col, from) {
  const S = 6, seen = new Set([`${from.x},${from.y}`]), q = [[from.x, from.y]], pts = [];
  while (q.length) {
    const [x, y] = q.pop();
    pts.push([x, y]);
    for (const [dx, dy] of [[S, 0], [-S, 0], [0, S], [0, -S]]) {
      const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
      if (!seen.has(k) && col.walkable(nx, ny, R)) { seen.add(k); q.push([nx, ny]); }
    }
  }
  return (x, y, r) => pts.some(([px, py]) => Math.hypot(px - x, py - y) < r);
}

for (const L of LEVELS) {
  test(`level ${L.index} (${L.name}): spawn walkable and objectives reachable`, () => {
    const col = colliderFor(L.index);
    assert.ok(col.walkable(L.spawn.x, L.spawn.y, R), 'spawn must be walkable');
    const can = reachable(col, L.spawn);
    const stations = L.type === 'multistage' ? L.stages.map((s) => s.station) : L.station ? [L.station] : [];
    for (const key of stations) assert.ok(can(STATIONS[key].x, STATIONS[key].y, 66), `station ${key} reachable`);
    if (L.type === 'clues') for (const s of CLUE_SPOTS) assert.ok(can(s.x, s.y, 56), `clue spot ${s.x},${s.y}`);
    if (L.type === 'investigation') {
      for (const [room, spots] of Object.entries(EVIDENCE_SPOTS)) {
        for (const s of spots) assert.ok(can(s.x, s.y, 56), `evidence spot ${room} ${s.x},${s.y}`);
      }
    }
    if (L.type === 'finale') assert.ok(can(1150, 215, 40), 'observation deck reachable');
  });
}

test('the Memory Core is sealed before level 7', () => {
  const can = reachable(colliderFor(6), LEVELS[6].spawn);
  assert.equal(can(1150, 1600, 40), false);
  assert.equal(can(965, 1300, 40), false);
});

test('the tutorial keeps her on the Observation Deck', () => {
  const can = reachable(colliderFor(0), LEVELS[0].spawn);
  assert.equal(can(500, 1292, 60), false, 'Engineering sealed');
  assert.equal(can(1150, 760, 60), false, 'Command sealed');
  assert.ok(can(STATIONS.diagnostics.x, STATIONS.diagnostics.y, 66), 'tutorial console reachable');
});

test('keepsakes and the archive terminal are reachable once their rooms open', () => {
  const can = reachable(colliderFor(8), LEVELS[8].spawn);
  for (const k of KEEPSAKES) assert.ok(can(k.x, k.y, 50), `keepsake ${k.id}`);
  assert.ok(can(ARCHIVE_TERMINAL.x, ARCHIVE_TERMINAL.y, 60), 'archive terminal');
});

test('every station sits inside its room', () => {
  for (const [k, s] of Object.entries(STATIONS)) assert.equal(roomAt(s.x, s.y)?.id, s.room, k);
});

test('drone patrol segments are clear of walls and props (all doors open)', () => {
  const col = colliderFor(8);
  for (const r of DRONE_ROUTES) {
    r.route.forEach(([x, y], i) => {
      const [nx, ny] = r.route[(i + 1) % r.route.length];
      const d = Math.hypot(nx - x, ny - y), n = Math.ceil(d / 5);
      for (let k = 0; k <= n; k++) {
        const px = x + ((nx - x) * k) / n, py = y + ((ny - y) * k) / n;
        assert.ok(col.walkable(px, py, 14), `route ${JSON.stringify(r.route)} blocked at ${px | 0},${py | 0}`);
      }
    });
  }
});

test('nine rooms, all named', () => {
  assert.equal(ROOMS.length, 9);
  for (const r of ROOMS) assert.ok(r.name && r.id);
});

test('no level spawns on top of an active drone patrol', () => {
  for (const L of LEVELS) {
    for (const r of DRONE_ROUTES.filter((d) => d.minLevel <= L.index && L.index < 8)) {
      r.route.forEach(([x, y], i) => {
        const [nx, ny] = r.route[(i + 1) % r.route.length];
        const len2 = (nx - x) ** 2 + (ny - y) ** 2 || 1;
        const t = Math.max(0, Math.min(1, ((L.spawn.x - x) * (nx - x) + (L.spawn.y - y) * (ny - y)) / len2));
        const d = Math.hypot(L.spawn.x - (x + t * (nx - x)), L.spawn.y - (y + t * (ny - y)));
        assert.ok(d > 70, `level ${L.index} spawn is ${d.toFixed(0)}px from a drone route`);
      });
    }
  }
});

test('clue terminals are not closer to the airlock console spot than the console itself', () => {
  const st = STATIONS.codebreaker;
  for (const s of CLUE_SPOTS) assert.ok(Math.hypot(s.x - st.x, s.y - st.y) > 80, `clue spot ${s.x},${s.y} crowds the console`);
});
