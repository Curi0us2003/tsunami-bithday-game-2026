import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../../src/core/rng.js';
import * as L from '../../src/missions/puzzles/signal.logic.js';

const COMBOS = [];
for (const v of ['standard', 'final']) for (const d of ['normal', 'hard', 'insane']) COMBOS.push([d, v]);

test('params per difficulty', () => {
  const n = L.getParams('normal'), h = L.getParams('hard'), i = L.getParams('insane');
  assert.deepEqual(n.rounds, [2, 3]);
  assert.deepEqual(h.rounds, [2, 3, 4]);
  assert.deepEqual(i.rounds, [3, 4, 5]);
  assert.equal(n.spectrum, 'clean'); assert.equal(h.spectrum, 'noisy'); assert.equal(i.spectrum, 'none');
  assert.ok(!n.noise && h.noise > 0 && i.noise > h.noise);
  assert.ok(i.ampControl && !h.ampControl && i.driftEvery > 0);
  const f = L.getParams('normal', 'final');
  assert.deepEqual(f.rounds, [5]); assert.ok(f.noise > 0 && f.ghosts > 0);
});

for (const [d, v] of COMBOS) {
  test(`targets on the slider grid with an exact solution (${d}/${v})`, () => {
    const P = L.getParams(d, v);
    for (let seed = 1; seed <= 40; seed++) {
      const rng = makeRng(seed);
      for (const K of P.rounds) {
        const target = L.generateTarget(K, P, rng);
        assert.equal(target.length, K);
        assert.equal(new Set(target.map((b) => b.f)).size, K, 'distinct carriers');
        for (const b of target) {
          assert.ok(Number.isInteger(b.f) && b.f >= 1 && b.f <= P.fMax);
          assert.ok(Number.isInteger(b.p) && b.p >= 0 && b.p < L.PHASE_STEPS);
          assert.ok(L.AMP_STEPS.includes(b.a) || L.BAND_AMPS.includes(b.a));
        }
        const bands = L.initialBands(target, P, rng);
        // non-amplitude bands are fixed to the right strength for that band index
        if (!P.ampControl) bands.forEach((b, i) => assert.equal(b.a, target[i].a));
        assert.ok(L.match(bands, target) < P.threshold, 'does not start solved');
        const sol = L.solution(target);
        const m = L.match(sol, target);
        assert.ok(Math.abs(m - 1) < 1e-9, `exact settings give 100% (got ${m})`);
        assert.ok(m >= P.threshold, 'threshold reachable');
        // solution must be enterable with the controls
        sol.forEach((s, i) => { if (!P.ampControl) assert.equal(s.a, bands[i].a); else assert.ok(L.AMP_STEPS.includes(s.a)); });
      }
    }
  });
}

test('match falls monotonically as one band phase moves away from the solution', () => {
  const P = L.getParams('hard');
  const target = L.generateTarget(3, P, makeRng(3));
  for (let band = 0; band < 3; band++) {
    let prev = 1.0000001;
    for (let k = 0; k <= L.PHASE_STEPS / 2; k++) {
      const bands = L.solution(target);
      bands[band].p = (bands[band].p + k) % L.PHASE_STEPS;
      const m = L.match(bands, target);
      assert.ok(m <= prev + 1e-9, `phase step ${k}: ${m} > ${prev}`);
      prev = m;
    }
    assert.ok(prev < 0.8);
  }
});

test('match falls monotonically as amplitude moves away (Insane)', () => {
  const P = L.getParams('insane');
  const target = [{ f: 3, p: 5, a: 1 }, { f: 7, p: 2, a: 0.5 }];
  let prev = 1.0000001;
  for (const a of [1, 0.75, 0.5, 0.25]) {
    const m = L.match([{ f: 3, p: 5, a }, target[1]], target);
    assert.ok(m <= prev + 1e-9); prev = m;
  }
  void P;
});

test('wrong frequency on any band fails the threshold; within one phase step passes', () => {
  for (const d of ['normal', 'hard', 'insane']) {
    const P = L.getParams(d);
    for (let seed = 1; seed <= 30; seed++) {
      const K = P.rounds[P.rounds.length - 1];
      const target = L.generateTarget(K, P, makeRng(seed));
      for (let i = 0; i < K; i++) {
        const b = L.solution(target);
        b[i].f = b[i].f === P.fMax ? b[i].f - 1 : b[i].f + 1;
        if (target.some((q, j) => j !== i && q.f === b[i].f)) continue;
        if (target[i].a >= 0.5) assert.ok(L.match(b, target) < P.threshold, `${d}: off-frequency band still passes`);
      }
      // a single 1-step phase error on any one band is still a pass (no pixel hunting)
      for (let i = 0; i < K; i++) {
        const b = L.solution(target);
        b[i].p = (b[i].p + 1) % L.PHASE_STEPS;
        assert.ok(L.match(b, target) >= P.threshold, `${d}: 1-step phase error fails`);
      }
    }
  }
});

test('scoring uses the clean target; interference only affects the display', () => {
  const P = L.getParams('insane');
  const rng = makeRng(8);
  const target = L.generateTarget(4, P, rng);
  const clean = L.sample(target);
  const ghosts = L.makeGhosts(target, P, rng);
  assert.ok(ghosts.every((g) => !target.some((b) => b.f === g.f)), 'ghost carriers never sit on real bands');
  const shown = L.displayed(clean, ghosts, P, 1.3, () => rng.next(), { at: 0.2, len: 0.1, kind: 'spike', amp: 1, life: 1 });
  assert.ok(L.matchSamples(shown, clean) < 0.999, 'display is corrupted');
  assert.ok(Math.abs(L.matchSamples(L.sample(L.solution(target)), clean) - 1) < 1e-9);
});

test('projection recovers amplitude and phase of a band', () => {
  const sig = L.sample([{ f: 5, p: 6, a: 0.75 }, { f: 2, p: 0, a: 1 }]);
  const pr = L.project(sig, 5);
  assert.ok(Math.abs(pr.amp - 0.75) < 1e-6);
  assert.ok(Math.abs(pr.phaseDeg - 90) < 1e-6);
  assert.ok(L.project(sig, 7).amp < 1e-6);
  const spec = L.spectrum(sig, 8);
  assert.ok(spec[2] > 0.99 && spec[5] > 0.7 && spec[3] < 1e-6);
});

test('hint: points at the band that is furthest off, with direction', () => {
  const target = [{ f: 3, p: 4, a: 1 }, { f: 6, p: 10, a: 0.75 }];
  // band 2 (index 1) way too low in frequency, band 1 slightly off phase
  let d = L.diagnose([{ f: 3, p: 5, a: 1 }, { f: 2, p: 10, a: 0.75 }], target);
  assert.equal(d.band, 1); assert.equal(d.issue, 'freq'); assert.equal(d.dir, 'up');
  // frequencies right, band 1 phase 90° behind
  d = L.diagnose([{ f: 3, p: 10, a: 1 }, { f: 6, p: 10, a: 0.75 }], target);
  assert.equal(d.band, 0); assert.equal(d.issue, 'phase'); assert.equal(d.dir, 'down');
  // amplitude only (Insane)
  d = L.diagnose([{ f: 3, p: 4, a: 0.25 }, { f: 6, p: 10, a: 0.75 }], target);
  assert.equal(d.issue, 'amp'); assert.equal(d.dir, 'up');
  assert.match(L.hintText([{ f: 3, p: 5, a: 1 }, { f: 2, p: 10, a: 0.75 }], target, L.getParams('hard')), /Band 2.*higher/);
  assert.equal(L.diagnose(L.solution(target), target).issue, null);
});

test('drift stays on the grid and moves exactly one band one step', () => {
  const rng = makeRng(4);
  const P = L.getParams('insane');
  const t0 = L.generateTarget(5, P, rng);
  const { target: t1, band } = L.drift(t0, rng);
  t1.forEach((b, i) => {
    assert.ok(Number.isInteger(b.p) && b.p >= 0 && b.p < L.PHASE_STEPS);
    if (i !== band) assert.equal(b.p, t0[i].p);
    else assert.equal(Math.abs(L.phaseDelta(t0[i].p, b.p)), 1);
  });
});
