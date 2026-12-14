import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../../src/core/rng.js';
import * as L from '../../src/missions/puzzles/coreActivation.logic.js';

const COMBOS = [];
for (const v of ['standard', 'final']) for (const d of ['normal', 'hard', 'insane']) COMBOS.push([d, v]);

const steady = (o) => ({ i: 0, a0: 0, w: 90, A: 0, nu: 0, psi: 0, kind: 'steady', ...o });

test('params: ring counts and windows per difficulty', () => {
  assert.equal(L.getParams('normal').rings, 3);
  assert.equal(L.getParams('hard').rings, 4);
  assert.equal(L.getParams('insane').rings, 5);
  assert.ok(L.getParams('insane').windowDeg < L.getParams('hard').windowDeg);
  assert.ok(!L.getParams('normal').unlockOnMiss && L.getParams('hard').unlockOnMiss && L.getParams('insane').unlockOnMiss);
  assert.ok(L.getParams('normal', 'final').rings === 4 && L.getParams('insane', 'final').rings === 5);
  assert.ok(L.getParams('hard', 'final').windowDeg < L.getParams('hard').windowDeg);
});

test('angle wrapping', () => {
  assert.equal(L.wrap(190), -170);
  assert.equal(L.wrap(-190), 170);
  assert.equal(L.wrap(360), 0);
  assert.equal(L.wrap(-180), 180);
  assert.equal(L.wrap(540 + 10), -170);
});

test('timing window: exact centre, edges, outside, and across the ±180 seam', () => {
  // notch centre reaches the beam (-90°) at t = 0 when a0 = -90
  const r = steady({ a0: -90, w: 90 });
  assert.ok(L.isAligned(r, 0, 10));
  assert.ok(L.isAligned(r, 9.9 / 90, 10));      // 9.9° past
  assert.ok(L.isAligned(r, -9.9 / 90, 10));     // 9.9° before
  assert.ok(!L.isAligned(r, 10.5 / 90, 10));
  assert.ok(!L.isAligned(r, 0.5, 10));
  // many turns later, same phase → aligned again (wrapping)
  assert.ok(L.isAligned(r, 4 * 7, 10)); // 7 full turns of 4s
  // counter-clockwise ring
  const ccw = steady({ a0: 270 + 5, w: -60 });
  assert.ok(L.isAligned(ccw, 0, 10));
  assert.ok(!L.isAligned(ccw, 0.5, 10));
  // window time = 2·window / speed
  assert.ok(Math.abs(L.windowTime(r, 10) - 20 / 90) < 1e-12);
});

test('attemptLock: hit advances, miss behaviour depends on difficulty', () => {
  const P = { windowDeg: 10, unlockOnMiss: false };
  const rings = [steady({ i: 0, a0: 0 }), steady({ i: 1, a0: -90 }), steady({ i: 2, a0: -90 })];
  // outermost (index 2) is active first
  assert.equal(L.activeIndex(rings, 0), 2);
  let r = L.attemptLock(0, 0, rings, P);
  assert.deepEqual([r.locked, r.result, r.ring], [1, 'lock', 2]);
  r = L.attemptLock(1, 0, rings, P);
  assert.deepEqual([r.locked, r.result, r.ring], [2, 'lock', 1]);
  // innermost misaligned at t=0 (a0 = 0 → 90° off)
  r = L.attemptLock(2, 0, rings, P);
  assert.deepEqual([r.locked, r.result, r.released], [2, 'miss', -1]);
  // Hard+: a miss unlocks the previous ring
  r = L.attemptLock(2, 0, rings, { ...P, unlockOnMiss: true });
  assert.deepEqual([r.locked, r.result, r.released], [1, 'miss', 1]);
  // a miss with nothing locked can't go negative
  r = L.attemptLock(0, 1, [steady({ a0: 0 })], { ...P, unlockOnMiss: true });
  assert.equal(r.locked, 0);
  // final lock → done
  r = L.attemptLock(2, -1, rings, P); // t=-1: ring0 at -90
  assert.equal(r.result, 'done'); assert.equal(r.locked, 3);
});

test('release flings a ring to the opposite side of the beam', () => {
  const r = steady({ a0: -90 });
  const rel = L.release(r, 3.3);
  assert.ok(Math.abs(Math.abs(L.offset(rel, 3.3)) - 180) < 1e-9);
});

for (const [d, v] of COMBOS) {
  test(`generated rings are fair (${d}/${v}): min window, regular passes, start off-beam`, () => {
    const P = L.getParams(d, v);
    for (let seed = 1; seed <= 60; seed++) {
      const rings = L.generateRings(P, makeRng(seed));
      assert.equal(rings.length, P.rings);
      for (const r of rings) {
        assert.ok(L.windowTime(r, P.windowDeg) * 1000 >= P.minWindowMs - 1e-6, `window too short: ${L.windowTime(r, P.windowDeg)}`);
        assert.ok(Math.abs(L.offset(r, 0)) > P.windowDeg, 'starts in the window');
        // from any moment there is a pass within 8 seconds
        for (const t0 of [0, 3.1, 11.7, 25]) assert.ok(L.nextWindow(r, t0, P.windowDeg, 8, 1 / 480) !== null, 'no pass for 8s');
        // sampled real window duration is at least the guarantee
        const s = L.nextWindow(r, 0, P.windowDeg, 10, 1 / 2000);
        let dur = 0; while (L.isAligned(r, s + dur, P.windowDeg) && dur < 5) dur += 1 / 2000;
        assert.ok(dur * 1000 >= P.minWindowMs - 2, `sampled window ${dur * 1000}ms`);
      }
    }
  });
}

test('variety: hard/insane include wobbling or reversing rings, both spin directions appear', () => {
  for (const d of ['hard', 'insane']) {
    const kinds = new Set(), dirs = new Set();
    for (let seed = 1; seed <= 30; seed++) for (const r of L.generateRings(L.getParams(d), makeRng(seed))) { kinds.add(r.kind); dirs.add(Math.sign(r.w)); }
    assert.ok(kinds.has('reverse') && kinds.has('wobble') && kinds.has('steady'), [...kinds].join());
    assert.ok(dirs.has(1) && dirs.has(-1));
  }
  const rev = L.generateRings(L.getParams('insane'), makeRng(1)).concat(...Array.from({ length: 20 }, (_, i) => L.generateRings(L.getParams('insane'), makeRng(i + 2)))).find((r) => r.kind === 'reverse');
  assert.ok(L.reverses(rev), 'reverse rings actually change direction');
});

test('hint names the active ring and a timing tip', () => {
  const P = L.getParams('hard');
  const rings = L.generateRings(P, makeRng(9));
  const h = L.hintFor(rings, 0, 0, P);
  assert.match(h, /outermost/);
  assert.match(h, /clockwise|counter-clockwise/);
  assert.match(h, /Next pass in/);
  assert.equal(L.hintFor(rings, rings.length, 0, P), null);
});
