import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../../src/core/rng.js';
import * as L from '../../src/missions/puzzles/asteroids.logic.js';

const COMBOS = [];
for (const v of ['standard', 'final']) for (const d of ['normal', 'hard', 'insane']) COMBOS.push([d, v]);

test('params: difficulty changes real mechanics; final is a ~35s dense sprint', () => {
  const n = L.getParams('normal'), h = L.getParams('hard'), i = L.getParams('insane');
  assert.ok(n.duration < h.duration && h.duration < i.duration);
  assert.ok(n.s1 < h.s1 && h.s1 < i.s1, 'faster');
  assert.ok(n.gap[0] > h.gap[0] && h.gap[0] > i.gap[0], 'tighter gaps');
  assert.ok(i.checkpoints.length < h.checkpoints.length, 'fewer checkpoints on insane');
  assert.ok(i.pool.mines && !n.pool.mines && !h.pool.mines, 'homing mines only on insane');
  const f = L.getParams('hard', 'final');
  assert.equal(f.duration, 35);
  assert.ok(f.density > h.density && f.s0 > h.s0);
  assert.equal(f.theme, 'core');
});

test('kinematics: X and tOf are inverse, speed ramps up', () => {
  const kin = L.makeKin(L.getParams('hard'));
  for (const t of [0, 1, 10, 37.5, 74, 75, 80]) assert.ok(Math.abs(kin.tOf(kin.X(t)) - t) < 1e-6);
  assert.ok(kin.speed(70) > kin.speed(5));
  assert.ok(Math.abs(kin.X(kin.T) - kin.D) < 1e-6);
});

test('circle collision', () => {
  assert.equal(L.circleHit(0, 0, 3, 5.9, 0, 3), true);
  assert.equal(L.circleHit(0, 0, 3, 6.1, 0, 3), false);
  assert.equal(L.circleHit(0, 0, 3, 3, 3, 2.5), true);
});

test('generation is deterministic per seed', () => {
  const P = L.getParams('hard');
  const a = L.generateRun(P, makeRng(42)), b = L.generateRun(P, makeRng(42));
  assert.equal(JSON.stringify(a.segs.map((s) => [s.kind, s.x0, s.obs.length])), JSON.stringify(b.segs.map((s) => [s.kind, s.x0, s.obs.length])));
  assert.deepEqual(a.dust, b.dust);
});

for (const [d, v] of COMBOS) {
  test(`fairness ${d}/${v}: a path always exists (start + every checkpoint respawn), 25 seeds`, () => {
    let fallbacks = 0, patterns = 0;
    const kinds = new Set();
    for (let seed = 1; seed <= 25; seed++) {
      const run = L.generateRun(L.getParams(d, v), makeRng(seed * 7919));
      assert.ok(L.validateRun(run), `seed ${seed}: no path from launch`);
      run.checkpoints.forEach((_, i) => assert.ok(L.validateRun(run, i), `seed ${seed}: no path from checkpoint ${i}`));
      for (const s of run.segs) {
        if (s.kind === 'calm' && s.checkpoint === undefined && s.x0 > 0 && s.x1 < run.goalX) fallbacks++;
        if (s.kind !== 'calm') { patterns++; kinds.add(s.kind); }
      }
      // checkpoint gates sit in an obstacle-free calm zone long enough to re-centre
      for (const cp of run.checkpoints) {
        const sp = run.kin.speed(cp.t);
        for (const s of run.segs) for (const o of s.obs) {
          const ox = o.m === 2 ? o.cx : o.x;
          assert.ok(ox < cp.x - sp * L.CALM_BEFORE + 1 || ox > cp.x + sp * L.CALM_AFTER - 1 || Math.abs(ox - cp.x) > 1e9, 'obstacle inside calm zone');
        }
      }
    }
    assert.ok(kinds.size >= 4, `variety: ${[...kinds]}`);
    assert.ok(fallbacks / patterns < 0.08, `too many fallback gaps: ${fallbacks}/${patterns}`);
  });
}

test('wall gaps: wide enough for Luna and each next gap is reachable at max (fair) speed', () => {
  for (const [d, v] of COMBOS) {
    const P = L.getParams(d, v);
    for (let seed = 1; seed <= 20; seed++) {
      const run = L.generateRun(P, makeRng(seed));
      for (const s of run.segs.filter((q) => q.kind === 'wall')) {
        const gaps = s.info.gaps;
        for (let i = 0; i < gaps.length; i++) {
          assert.ok(gaps[i].w > 2 * (L.PLAYER_R + L.V.inflate) + 6, 'gap too narrow');
          if (i === 0) continue;
          const dt = run.kin.tOf(gaps[i].x - L.P0) - run.kin.tOf(gaps[i - 1].x - L.P0);
          // travel needed between the two safe windows (gap centres) vs. what Luna can do
          assert.ok(Math.abs(gaps[i].g - gaps[i - 1].g) <= L.PLAYER_VMAX * dt, `${d}/${v} seed ${seed}: gap jump too far`);
        }
        // the gap really is empty (no rock intrudes into it)
        for (const g of gaps) for (const o of s.obs) {
          if (Math.abs(o.x - g.x) > 3) continue;
          assert.ok(o.y + o.r <= g.g - g.w / 2 + 1e-6 || o.y - o.r >= g.g + g.w / 2 - 1e-6, 'rock inside gap');
        }
      }
    }
  }
});

test('stardust and energy cells lie on the validated path (collectable without a hit)', () => {
  for (const [d, v] of COMBOS) {
    const run = L.generateRun(L.getParams(d, v), makeRng(99));
    const p = { x: 0, y: 0 };
    assert.ok(run.dustTotal >= 20, 'enough stardust');
    assert.ok(run.dustNeeded <= run.dustTotal);
    for (const dust of run.dust) {
      const t = run.kin.tOf(dust.x - L.P0);
      for (const s of run.segs) for (const o of s.obs) {
        L.obstaclePos(o, t, p);
        assert.ok(!L.circleHit(dust.x, dust.y, L.PLAYER_R, p.x, p.y, o.r), `${d}/${v}: dust under a rock`);
      }
    }
  }
});

test('homing mines are always out-runnable', () => {
  // worst case: mine chases directly; Luna flees laterally with headroom to spare
  assert.ok(L.MINE_SPEED + L.MINE_DRIFT < L.PLAYER_VMAX * L.V.factor);
  assert.ok(L.MINE_LIFE < 8);
});

test('hint text describes the upcoming pattern', () => {
  const run = L.generateRun(L.getParams('hard'), makeRng(5));
  const seg = L.nextSegment(run, 0);
  assert.ok(seg && seg.kind !== 'calm');
  const txt = L.describeSegment(seg);
  assert.ok(txt.length > 30);
  const wall = run.segs.find((s) => s.kind === 'wall');
  if (wall) assert.match(L.describeSegment(wall), /gap/i);
});
