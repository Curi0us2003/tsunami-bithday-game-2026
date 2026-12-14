import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../../src/core/rng.js';
import { PARAMS, getParams, generateRound, checkInput, roundCount, glyphPitch, GLYPH_COUNT, columnsFor } from '../../src/missions/puzzles/memorySequence.logic.js';

const ALL = [
  ...['normal', 'hard', 'insane'].map((d) => [d, 'standard', getParams(d)]),
  ...['normal', 'hard', 'insane'].map((d) => [d, 'final', getParams(d, 'final')]),
];

test('rounds and lengths per difficulty', () => {
  assert.equal(roundCount(getParams('normal')), 3);
  assert.equal(roundCount(getParams('hard')), 4);
  assert.equal(roundCount(getParams('insane')), 5);
  assert.deepEqual(PARAMS.normal.lengths, [4, 5, 6]);
  assert.deepEqual(PARAMS.hard.lengths, [5, 6, 7, 8]);
  assert.deepEqual(PARAMS.insane.lengths, [6, 7, 8, 9, 10]);
  assert.equal(Math.max(...PARAMS.normal.symbols), 9);
  assert.equal(Math.max(...PARAMS.hard.symbols), 12);
  assert.equal(Math.max(...PARAMS.insane.symbols), 16);
  for (const d of ['normal', 'hard', 'insane']) assert.equal(roundCount(getParams(d, 'final')), 2);
  // difficulty escalates real mechanics
  assert.ok(PARAMS.normal.distractors.every((x) => x === 0));
  assert.ok(PARAMS.hard.distractors.every((x) => x > 0));
  assert.ok(PARAMS.insane.shuffle && !PARAMS.hard.shuffle);
  assert.ok(PARAMS.insane.reverse.some(Boolean));
  assert.ok(PARAMS.normal.maxMistakes > PARAMS.hard.maxMistakes && PARAMS.hard.maxMistakes > PARAMS.insane.maxMistakes);
  for (const [, , p] of ALL) if (p !== PARAMS.normal && p !== PARAMS.hard && p !== PARAMS.insane) {
    assert.ok(p.reverse.some(Boolean), 'final has a reverse round');
    assert.ok(p.distractors.every((x) => x > 0), 'final has distractors');
  }
});

test('symbols and length never decrease across rounds', () => {
  for (const [d, v, p] of ALL) {
    for (let r = 1; r < roundCount(p); r++) {
      assert.ok(p.lengths[r] > p.lengths[r - 1], `${d}/${v} length`);
      assert.ok(p.symbols[r] >= p.symbols[r - 1], `${d}/${v} symbols`);
    }
  }
});

test('generated rounds are always possible and fair', () => {
  for (const [d, v, p] of ALL) {
    for (let seed = 1; seed <= 150; seed++) {
      const rng = makeRng(seed);
      for (let r = 0; r < roundCount(p); r++) {
        const g = generateRound(p, r, rng);
        assert.equal(g.layout.length, p.symbols[r]);
        assert.equal(new Set(g.layout).size, g.layout.length, 'unique glyphs on the board');
        assert.ok(g.layout.every((x) => x >= 0 && x < GLYPH_COUNT));
        assert.equal(g.sequence.length, p.lengths[r]);
        assert.ok(g.sequence.every((x) => g.layout.includes(x)), 'sequence only uses glyphs on the board');
        for (let i = 1; i < g.sequence.length; i++) assert.notEqual(g.sequence[i], g.sequence[i - 1], 'no immediate repeats');
        assert.deepEqual(g.expected, g.reverse ? g.sequence.slice().reverse() : g.sequence);
        assert.equal(g.reverse, !!p.reverse[r]);
        // the time budget always allows a calm press per step
        assert.ok(g.recallSec >= g.sequence.length * 0.9 + 2, `${d}/${v} r${r} recall time`);
        // the timeline replays the exact sequence
        const steps = g.timeline.filter((e) => e.kind === 'step');
        assert.deepEqual(steps.map((e) => e.glyph), g.sequence);
        const decoys = g.timeline.filter((e) => e.kind === 'decoy');
        assert.equal(decoys.length, Math.min(p.distractors[r], p.lengths[r] - 1));
        if (g.shuffledLayout) {
          assert.deepEqual(g.shuffledLayout.slice().sort((a, b) => a - b), g.layout.slice().sort((a, b) => a - b));
          assert.ok(g.shuffledLayout.filter((x, i) => x !== g.layout[i]).length >= Math.ceil(g.layout.length * 0.75));
        } else assert.ok(!p.shuffle);
      }
    }
  }
});

test('distractors never coincide with real steps', () => {
  for (const [, , p] of ALL) {
    for (let seed = 1; seed <= 150; seed++) {
      const rng = makeRng(seed * 7);
      for (let r = 0; r < roundCount(p); r++) {
        const g = generateRound(p, r, rng);
        const tl = g.timeline;
        for (let i = 0; i < tl.length; i++) {
          // no overlap in time with any other event
          for (let j = i + 1; j < tl.length; j++) assert.ok(tl[j].t >= tl[i].t + tl[i].dur, 'events overlap');
          if (tl[i].kind !== 'decoy') continue;
          // never first/last, never two decoys in a row, never the same glyph as a neighbouring real step
          assert.ok(i > 0 && i < tl.length - 1);
          assert.equal(tl[i - 1].kind, 'step');
          assert.equal(tl[i + 1].kind, 'step');
          assert.notEqual(tl[i].glyph, tl[i - 1].glyph);
          assert.notEqual(tl[i].glyph, tl[i + 1].glyph);
        }
        assert.ok(g.playbackMs >= tl[tl.length - 1].t + tl[tl.length - 1].dur);
      }
    }
  }
});

test('checkInput follows the expected order', () => {
  const exp = [3, 1, 4];
  assert.equal(checkInput(exp, [], 3), 'ok');
  assert.equal(checkInput(exp, [], 1), 'wrong');
  assert.equal(checkInput(exp, [3, 1], 4), 'done');
  assert.equal(checkInput(exp, [3, 1, 4], 4), 'wrong');
});

test('every glyph has a distinct tone; grid columns are sensible', () => {
  const pitches = Array.from({ length: GLYPH_COUNT }, (_, g) => glyphPitch(g));
  assert.equal(new Set(pitches.map((x) => x.toFixed(4))).size, GLYPH_COUNT);
  assert.equal(columnsFor(9), 3);
  assert.equal(columnsFor(16), 4);
  assert.equal(columnsFor(6), 3);
});
