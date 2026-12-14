import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../../src/core/rng.js';
import { PARAMS, getParams, generateDiagnostics, pressSwitch, holdStep, SYSTEMS } from '../../src/missions/puzzles/diagnostics.logic.js';

const ALL = ['normal', 'hard', 'insane'].flatMap((d) => [getParams(d), getParams(d, 'final')]);

test('difficulty changes real mechanics', () => {
  assert.equal(PARAMS.normal.switches, 4);
  assert.equal(PARAMS.hard.switches, 5);
  assert.equal(PARAMS.insane.switches, 6);
  assert.equal(PARAMS.normal.timer, null);
  assert.equal(PARAMS.hard.timer, null);
  assert.ok(PARAMS.insane.timer >= 60, 'generous insane timer');
  assert.equal(PARAMS.normal.showMode, 'steady');
  assert.equal(PARAMS.hard.showMode, 'flash');
  assert.ok(PARAMS.normal.holdSec < PARAMS.hard.holdSec && PARAMS.hard.holdSec < PARAMS.insane.holdSec);
  assert.ok(PARAMS.normal.drainPerSec < PARAMS.insane.drainPerSec);
});

test('generated orders are permutations, never trivial', () => {
  for (const p of ALL) {
    for (let s = 1; s <= 200; s++) {
      const g = generateDiagnostics(p, makeRng(s));
      assert.equal(g.systems.length, p.switches);
      assert.equal(new Set(g.systems.map((x) => x.id)).size, p.switches);
      assert.ok(g.systems.every((x) => SYSTEMS.includes(x)));
      assert.deepEqual(g.order.slice().sort(), Array.from({ length: p.switches }, (_, i) => i));
      assert.ok(!g.order.every((v, i) => v === i), 'not left-to-right');
      assert.ok(!g.order.every((v, i) => v === p.switches - 1 - i), 'not right-to-left');
    }
  }
});

test('pressing switches follows the order; wrong press resets', () => {
  const order = [2, 0, 3, 1];
  let st = { order, progress: 0 };
  let r = pressSwitch(st, 2); assert.equal(r.result, 'ok'); assert.equal(r.progress, 1);
  st.progress = r.progress;
  r = pressSwitch(st, 2); assert.equal(r.result, 'ignored', 'already on'); assert.equal(r.progress, 1);
  r = pressSwitch(st, 3); assert.equal(r.result, 'wrong'); assert.equal(r.progress, 0);
  st = { order, progress: 0 };
  for (const [i, idx] of order.entries()) {
    r = pressSwitch(st, idx);
    assert.equal(r.result, i === order.length - 1 ? 'done' : 'ok');
    st.progress = r.progress;
  }
  assert.equal(pressSwitch(st, 0).result, 'ignored');
});

test('boot bar fills while held and drains when released', () => {
  const p = getParams('hard');
  let f = 0, t = 0;
  while (f < 1) { f = holdStep(f, 1 / 60, true, p); t += 1 / 60; assert.ok(t < 10); }
  assert.ok(Math.abs(t - p.holdSec) < 0.05, `fills in holdSec (${t})`);
  f = holdStep(0.5, 0.2, false, p);
  assert.ok(f < 0.5 && f >= 0);
  assert.equal(holdStep(0.05, 1, false, p), 0);
  assert.equal(holdStep(0.99, 1, true, p), 1);
});
