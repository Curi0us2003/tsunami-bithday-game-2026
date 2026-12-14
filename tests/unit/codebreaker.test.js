import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../../src/core/rng.js';
import {
  PARAMS, prepare, solve, checkClue, feedback, countSolutions, findDeduction, readState, codeSpace,
} from '../../src/missions/puzzles/codebreaker.logic.js';

const SEEDS = { normal: 40, hard: 25, insane: 8 };

test('feedback counts bulls and cows', () => {
  assert.deepEqual(feedback([1, 2, 3, 4], [1, 3, 5, 6]), { bulls: 1, cows: 1 });
  assert.deepEqual(feedback([7, 8, 9, 0], [1, 2, 3, 4]), { bulls: 0, cows: 0 });
  assert.deepEqual(feedback([4, 3, 2, 1], [1, 2, 3, 4]), { bulls: 0, cows: 4 });
});

test('search space sizes', () => {
  assert.equal(codeSpace(4).count, 5040);
  assert.equal(codeSpace(5).count, 30240);
});

test('solver agrees with brute force on a hand-made clue set', () => {
  const clues = [
    { type: 'probe', guess: [1, 2, 3, 4], bulls: 1, cows: 1 },
    { type: 'sum2', i: 0, j: 1, s: 7 },
    { type: 'absent', digits: [0, 9] },
  ];
  const sols = solve(clues, 4);
  assert.ok(sols.length > 1);
  for (const s of sols) for (const c of clues) assert.ok(checkClue(c, s));
  assert.equal(countSolutions(clues, 4), sols.length);
});

for (const diff of ['normal', 'hard', 'insane']) {
  test(`${diff}: every case has exactly one solution, the real code`, () => {
    const P = PARAMS[diff];
    for (let s = 1; s <= SEEDS[diff]; s++) {
      const p = prepare(diff, makeRng(s * 104729 + 7));
      assert.equal(p.length, P.length);
      assert.equal(new Set(p.code).size, P.length, 'unique digits');
      const sols = solve(p.clues, p.length);
      assert.equal(sols.length, 1, `seed ${s}`);
      assert.deepEqual(sols[0], p.code);
      for (const c of p.clues) assert.ok(checkClue(c, p.code));
      // contract shape
      assert.ok(p.collectibles.length >= 4 && p.collectibles.length <= 7);
      for (const c of p.collectibles) {
        assert.equal(c.room, 'navigation');
        assert.ok(c.id && c.title && c.text);
      }
      assert.deepEqual(JSON.parse(JSON.stringify(p)), p, 'JSON-serialisable');
    }
  });

  test(`${diff}: no single clue or small subset suffices`, () => {
    for (let s = 1; s <= SEEDS[diff]; s++) {
      const p = prepare(diff, makeRng(s * 7919 + 3));
      const n = p.clues.length;
      const extra = PARAMS[diff].extraClues;
      const maxSize = Math.max(3, n - 1 - extra);
      for (let m = 1; m < (1 << n) - 1; m++) {
        const sub = p.clues.filter((_, i) => m & (1 << i));
        if (sub.length > maxSize) continue;
        assert.ok(countSolutions(sub, p.length) > 1, `seed ${s}: subset of ${sub.length} solves it`);
      }
      if (extra === 0) { // minimal set: every single clue is needed
        for (let i = 0; i < n; i++) assert.ok(countSolutions(p.clues.filter((_, k) => k !== i), p.length) > 1);
      }
    }
  });
}

test('hint deductions are valid and never cross out the real digit', () => {
  for (const diff of ['normal', 'hard']) {
    for (let s = 1; s <= 6; s++) {
      const p = prepare(diff, makeRng(s * 31337));
      const L = p.length;
      const crossed = new Array(L).fill(0);
      // follow Bolt's hints until the grid is fully deduced
      for (let step = 0; step < 80; step++) {
        const h = findDeduction(p.clues, L, crossed, p.code, []);
        if (h.kind === 'done') break;
        assert.ok(['single', 'pair', 'all'].includes(h.kind), h.text);
        assert.notEqual(h.digit, p.code[h.slot], 'hint must not eliminate the answer');
        crossed[h.slot] |= 1 << h.digit;
      }
      // after following hints, each slot has exactly the real digit left
      for (let i = 0; i < L; i++) assert.equal(crossed[i] | (1 << p.code[i]), 0x3ff);
    }
  }
});

test('hint warns when the real digit was crossed out, and points to unread terminals', () => {
  const p = prepare('normal', makeRng(99));
  const crossed = new Array(p.length).fill(0);
  crossed[0] = 1 << p.code[0];
  assert.equal(findDeduction(p.clues, p.length, crossed, p.code).kind, 'warn');
  const h = findDeduction([], p.length, new Array(p.length).fill(0), p.code, [3]);
  assert.equal(h.kind, 'missing');
  assert.match(h.text, /Terminal 3/);
});

test('readState handles partial / missing collected lists', () => {
  const p = prepare('hard', makeRng(5));
  const part = readState({ prepared: p, collected: [p.clues[1].id] }, () => { throw new Error('no fallback'); });
  assert.equal(part.read.length, 1);
  assert.equal(part.missing.length, p.clues.length - 1);
  assert.ok(!part.missing.includes(p.clues[1].terminal));
  const none = readState({ prepared: p }, () => { throw new Error('no fallback'); });
  assert.equal(none.read.length, 0);
  const fb = readState({}, () => p);
  assert.equal(fb.read.length, p.clues.length, 'no prepared -> generate & treat all as read');
});
