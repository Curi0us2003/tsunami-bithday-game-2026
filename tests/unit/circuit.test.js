import test from 'node:test';
import assert from 'node:assert/strict';
import { makeRng } from '../../src/core/rng.js';
import {
  PARAMS, getParams, moveBudget, generateCircuit, spanningTree, power, goalMet, minMoves, solveFull,
  minMovesGenerator, orientations, turnCost, cwTurns, rotate, rotCW, neighbor, opp, findHint, pieceKind,
} from '../../src/missions/puzzles/circuit.logic.js';

/** edges of a mask set as a graph; returns true if it is a spanning tree with matching arms */
function isSpanningTree(n, masks) {
  let edges = 0;
  for (let i = 0; i < n * n; i++) {
    for (let d = 0; d < 4; d++) {
      if (!((masks[i] >> d) & 1)) continue;
      const j = neighbor(n, i, d);
      if (j < 0 || !((masks[j] >> opp(d)) & 1)) return false;
      edges++;
    }
  }
  edges /= 2;
  if (edges !== n * n - 1) return false;
  const seen = new Set([0]); const q = [0];
  while (q.length) { const i = q.pop(); for (let d = 0; d < 4; d++) if ((masks[i] >> d) & 1) { const j = neighbor(n, i, d); if (!seen.has(j)) { seen.add(j); q.push(j); } } }
  return seen.size === n * n;
}

/** exhaustive minimum for tiny boards */
function bruteMin(board, rule) {
  const free = [];
  for (let i = 0; i < board.size ** 2; i++) if (!board.fixed[i]) free.push(i);
  const opts = free.map((i) => orientations(board.sol[i]));
  const tiles = board.tiles.slice();
  let best = Infinity;
  const rec = (k, cost) => {
    if (cost >= best) return;
    if (k === free.length) { if (goalMet(board, tiles, rule)) best = cost; return; }
    const i = free[k];
    for (const m of opts[k]) { const prev = tiles[i]; tiles[i] = m; rec(k + 1, cost + turnCost(board.tiles[i], m)); tiles[i] = prev; }
  };
  rec(0, 0);
  return best;
}

test('rotation helpers and symmetry', () => {
  assert.equal(rotCW(0b0001), 0b0010);
  assert.equal(rotCW(0b1000), 0b0001);
  assert.equal(rotate(0b0011, 4), 0b0011);
  assert.equal(orientations(0b0101).length, 2); // straight
  assert.equal(orientations(0b1111).length, 1); // cross
  assert.equal(orientations(0b0011).length, 4); // elbow
  assert.equal(turnCost(0b0101, 0b1010), 1);
  assert.equal(turnCost(0b0001, 0b1000), 1); // one CCW turn
  assert.equal(cwTurns(0b0001, 0b1000), 3);
  assert.equal(turnCost(0b0001, 0b0100), 2);
  assert.equal(pieceKind(0b0101), 'straight');
  assert.equal(pieceKind(0b0111), 'tee');
});

test('generated boards are spanning trees covering the grid', () => {
  for (let s = 1; s <= 40; s++) {
    const n = 3 + (s % 7);
    const sol = spanningTree(n, makeRng(s));
    assert.ok(isSpanningTree(n, sol), `tree n=${n} seed=${s}`);
    const b = generateCircuit({ size: n, rule: s % 2 ? 'full' : 'generator' }, makeRng(s * 31));
    assert.ok(isSpanningTree(n, b.sol));
    assert.equal(b.tiles.length, n * n);
    // every tile is a rotation of its solution piece; fixed tiles untouched
    b.tiles.forEach((m, i) => { assert.ok(orientations(b.sol[i]).includes(m)); if (b.fixed[i]) assert.equal(m, b.sol[i]); });
    assert.equal(pieceKind(b.sol[b.source]), 'end');
    assert.notEqual(b.source, b.gen);
  }
});

test('the solved orientation powers the generator with zero leaks', () => {
  for (let s = 1; s <= 30; s++) {
    const b = generateCircuit({ size: 4 + (s % 6), rule: 'full' }, makeRng(s));
    const p = power(b, b.sol);
    assert.ok(p.genOn);
    assert.equal(p.leaks.length, 0);
    assert.equal(p.count, b.size * b.size);
    assert.ok(goalMet(b, b.sol, 'full'));
    assert.ok(goalMet(b, b.sol, 'generator'));
  }
});

test('scrambles are never already solved and need real work', () => {
  for (let s = 1; s <= 60; s++) {
    const rule = s % 2 ? 'full' : 'generator';
    const n = 5 + (s % 5);
    const b = generateCircuit({ size: n, rule }, makeRng(s * 7 + 1));
    assert.equal(goalMet(b, b.tiles, rule), false, `seed ${s}`);
    assert.ok(b.minMoves >= (rule === 'full' ? 2 * n : Math.ceil(n * 1.4)) - 2, `too easy: ${b.minMoves} n=${n} ${rule}`);
  }
});

test('min-rotation count matches exhaustive search on small boards', () => {
  let checked = 0;
  for (let s = 1; s <= 25; s++) {
    for (const rule of ['generator', 'full']) {
      const b = generateCircuit({ size: 3, rule }, makeRng(s * 13));
      assert.equal(minMoves(b, b.tiles, rule), bruteMin(b, rule), `3x3 seed ${s} ${rule}`);
      checked++;
    }
  }
  // 4x4 generator rule: also exhaustive (pieces with symmetry keep this tractable)
  for (let s = 1; s <= 4; s++) {
    const b = generateCircuit({ size: 4, rule: 'generator' }, makeRng(s * 101));
    assert.equal(minMoves(b, b.tiles, 'generator'), bruteMin(b, 'generator'), `4x4 seed ${s}`);
    checked++;
  }
  assert.ok(checked > 50);
});

test('full-rule solver returns a valid, optimal-or-better-than-generated assignment', () => {
  for (let s = 1; s <= 20; s++) {
    const b = generateCircuit({ size: 6 + (s % 4), rule: 'full' }, makeRng(s * 3));
    const r = solveFull(b);
    assert.ok(r.exact);
    assert.ok(goalMet(b, r.assignment, 'full'));
    const cost = r.assignment.reduce((c, m, i) => c + turnCost(b.tiles[i], m), 0);
    assert.equal(cost, r.cost);
    const genCost = b.sol.reduce((c, m, i) => c + turnCost(b.tiles[i], m), 0);
    assert.ok(r.cost <= genCost);
  }
});

test('generator-rule Dijkstra path is realisable and the hint makes progress', () => {
  for (let s = 1; s <= 30; s++) {
    const b = generateCircuit({ size: 5 + (s % 3), rule: 'generator' }, makeRng(s * 5));
    const g = minMovesGenerator(b);
    assert.ok(Number.isFinite(g.cost));
    // apply hints until solved; each hint must lower the remaining minimum by exactly its cost
    const tiles = b.tiles.slice();
    let left = minMoves(b, tiles), steps = 0;
    while (!goalMet(b, tiles)) {
      const h = findHint(b, tiles);
      assert.ok(h, 'hint available');
      tiles[h.i] = h.target;
      const after = minMoves(b, tiles);
      assert.equal(after, left - Math.min(h.cw, 4 - h.cw));
      left = after;
      assert.ok(++steps < 100);
    }
    assert.equal(left, 0);
  }
});

test('params: difficulty changes real mechanics; budgets exceed minimum', () => {
  assert.deepEqual(PARAMS.normal.rounds, [5, 6]);
  assert.deepEqual(PARAMS.hard.rounds, [5, 6, 7]);
  assert.deepEqual(PARAMS.insane.rounds, [6, 7, 8]);
  assert.equal(PARAMS.insane.rule, 'full');
  assert.equal(PARAMS.insane.outOfMoves, 'fail');
  assert.equal(PARAMS.normal.timer, null);
  assert.ok(PARAMS.hard.timer.length === 3);
  for (const d of ['normal', 'hard', 'insane']) {
    const f = getParams(d, 'final');
    assert.equal(f.rule, 'full');
    assert.equal(f.rounds.length, 1);
    assert.ok(moveBudget(40, getParams(d)) > 40);
  }
  assert.equal(getParams('insane', 'final').rounds[0], 9);
  assert.equal(getParams('hard', 'final').rounds[0], 8);
});
