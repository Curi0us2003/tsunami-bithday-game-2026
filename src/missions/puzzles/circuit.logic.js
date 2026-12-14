// Pure, DOM-free logic for the "Power Restoration" circuit puzzle (net-style rotation puzzle).
// A tile is a 4-bit mask of open arms: bit d set = arm towards direction d.
// Directions: 0 = N, 1 = E, 2 = S, 3 = W. Rotating clockwise shifts every arm d -> d+1.

export const DX = [0, 1, 0, -1];
export const DY = [-1, 0, 1, 0];
export const DIR_NAMES = ['north', 'east', 'south', 'west'];
export const opp = (d) => (d + 2) & 3;

export const rotCW = (m) => ((m << 1) | (m >> 3)) & 15;
export function rotate(m, k) {
  k = ((k % 4) + 4) % 4;
  for (let i = 0; i < k; i++) m = rotCW(m);
  return m;
}
export const popcount = (m) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);

/** 'end' | 'straight' | 'elbow' | 'tee' | 'cross' | 'empty' */
export function pieceKind(m) {
  const c = popcount(m);
  if (c === 0) return 'empty';
  if (c === 1) return 'end';
  if (c === 2) return m === 5 || m === 10 ? 'straight' : 'elbow';
  if (c === 3) return 'tee';
  return 'cross';
}

/** distinct orientations of a piece (symmetry aware): straight 2, cross 1, others 4 */
export function orientations(m) {
  const out = [];
  for (let k = 0; k < 4; k++) { const r = rotate(m, k); if (!out.includes(r)) out.push(r); }
  return out;
}

/** smallest number of clockwise quarter turns turning `cur` into `target` (Infinity if impossible) */
export function cwTurns(cur, target) {
  for (let k = 0; k < 4; k++) if (rotate(cur, k) === target) return k;
  return Infinity;
}
/** moves to reach target when both CW and CCW turns cost one move each */
export function turnCost(cur, target) {
  const k = cwTurns(cur, target);
  return k === Infinity ? k : Math.min(k, 4 - k);
}

export const PARAMS = {
  normal: {
    rounds: [5, 6], rule: 'generator', budgetFactor: 2.0, budgetExtra: 8,
    timer: null, timerExpiry: 'reset', outOfMoves: 'reset', damage: 5,
  },
  hard: {
    rounds: [5, 6, 7], rule: 'generator', budgetFactor: 1.6, budgetExtra: 5,
    timer: [100, 130, 170], timerExpiry: 'reset', outOfMoves: 'reset', damage: 8,
  },
  insane: {
    rounds: [6, 7, 8], rule: 'full', budgetFactor: 1.35, budgetExtra: 3,
    timer: [120, 180, 240], timerExpiry: 'fail', outOfMoves: 'fail', damage: 12,
  },
  final: {
    normal: { rounds: [8], rule: 'full', budgetFactor: 1.8, budgetExtra: 8, timer: null, timerExpiry: 'reset', outOfMoves: 'reset', damage: 5 },
    hard: { rounds: [8], rule: 'full', budgetFactor: 1.5, budgetExtra: 5, timer: [300], timerExpiry: 'reset', outOfMoves: 'reset', damage: 8 },
    insane: { rounds: [9], rule: 'full', budgetFactor: 1.3, budgetExtra: 3, timer: [300], timerExpiry: 'fail', outOfMoves: 'fail', damage: 12 },
  },
};
export function getParams(difficulty = 'hard', variant = 'standard') {
  const d = PARAMS[difficulty] ? difficulty : 'hard';
  return variant === 'final' ? PARAMS.final[d] : PARAMS[d];
}
export const moveBudget = (min, p) => Math.ceil(min * p.budgetFactor) + p.budgetExtra;

// ---------------------------------------------------------------- generation

/**
 * random spanning tree over an n×n grid -> masks. "Growing tree": mostly extends the newest
 * branch (long corridors of straights/elbows, few shortcuts) and sometimes a random one (branches).
 */
export function spanningTree(n, rng, newestBias = 0.6) {
  const sol = new Array(n * n).fill(0);
  const inTree = new Uint8Array(n * n);
  const active = [rng.int(0, n * n - 1)];
  inTree[active[0]] = 1;
  while (active.length) {
    const k = rng.chance(newestBias) ? active.length - 1 : rng.int(0, active.length - 1);
    const i = active[k];
    const dirs = [];
    for (let d = 0; d < 4; d++) { const j = neighbor(n, i, d); if (j >= 0 && !inTree[j]) dirs.push(d); }
    if (!dirs.length) { active.splice(k, 1); continue; }
    const d = rng.pick(dirs), j = neighbor(n, i, d);
    sol[i] |= 1 << d; sol[j] |= 1 << opp(d);
    inTree[j] = 1; active.push(j);
  }
  return sol;
}

export function neighbor(n, i, d) {
  const x = (i % n) + DX[d], y = ((i / n) | 0) + DY[d];
  return x >= 0 && y >= 0 && x < n && y < n ? y * n + x : -1;
}

/** power flow from the source over matching arms */
export function power(board, tiles = board.tiles) {
  const n = board.size;
  const powered = new Uint8Array(n * n);
  const q = [board.source]; powered[board.source] = 1;
  const leaks = [];
  while (q.length) {
    const i = q.shift();
    for (let d = 0; d < 4; d++) {
      if (!(tiles[i] & (1 << d))) continue;
      const j = neighbor(n, i, d);
      if (j < 0 || !(tiles[j] & (1 << opp(d)))) { leaks.push({ i, d }); continue; }
      if (!powered[j]) { powered[j] = 1; q.push(j); }
    }
  }
  let count = 0; for (const p of powered) count += p;
  return { powered, leaks, count, genOn: !!powered[board.gen] };
}

export function goalMet(board, tiles = board.tiles, rule = board.rule) {
  const p = power(board, tiles);
  if (rule === 'full') return p.count === board.size * board.size && p.leaks.length === 0;
  return p.genOn;
}

/** exact minimum moves for 'generator' rule: cheapest simple path source -> generator (Dijkstra) */
export function minMovesGenerator(board, tiles = board.tiles) {
  const n = board.size, N = n * n;
  const cost = (i, s, t) => {
    const need = (1 << s) | (1 << t);
    if (board.fixed[i]) return (tiles[i] & need) === need ? 0 : Infinity;
    let best = Infinity;
    for (let k = 0; k < 4; k++) if ((rotate(tiles[i], k) & need) === need) best = Math.min(best, Math.min(k, 4 - k));
    return best;
  };
  // state = cell*4 + entry side
  const dist = new Float64Array(N * 4).fill(Infinity);
  const prev = new Int32Array(N * 4).fill(-1);
  const prevT = new Int8Array(N * 4).fill(-1);
  const heap = [];
  const push = (s, dd) => { heap.push([dd, s]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
  const pop = () => { const top = heap[0]; const last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
  for (let d = 0; d < 4; d++) {
    if (!(tiles[board.source] & (1 << d))) continue;
    const j = neighbor(n, board.source, d);
    if (j < 0) continue;
    const s = j * 4 + opp(d);
    dist[s] = 0; prev[s] = -2; push(s, 0);
  }
  let goal = -1, goalCost = Infinity;
  while (heap.length) {
    const [dd, st] = pop();
    if (dd > dist[st]) continue;
    const i = st >> 2, s = st & 3;
    if (i === board.gen) {
      const c = board.fixed[i] ? ((tiles[i] >> s) & 1 ? 0 : Infinity) : cost(i, s, s);
      if (dd + c < goalCost) { goalCost = dd + c; goal = st; }
      continue;
    }
    if (dd >= goalCost) break;
    if (i === board.source) continue;
    for (let t = 0; t < 4; t++) {
      if (t === s) continue;
      const j = neighbor(n, i, t);
      if (j < 0) continue;
      const c = cost(i, s, t);
      if (c === Infinity) continue;
      const ns = j * 4 + opp(t);
      if (dd + c < dist[ns]) { dist[ns] = dd + c; prev[ns] = st; prevT[ns] = t; push(ns, dd + c); }
    }
  }
  if (goal < 0) return { cost: Infinity, path: [], exact: true };
  // reconstruct: list of {i, s, t}
  const path = [{ i: goal >> 2, s: goal & 3, t: goal & 3 }];
  let st = goal;
  while (prev[st] >= 0) { const p = prev[st]; path.unshift({ i: p >> 2, s: p & 3, t: prevT[st] }); st = p; }
  const seen = new Set(path.map((p) => p.i));
  return { cost: goalCost, path, exact: seen.size === path.length };
}

/**
 * Exact minimum moves for the 'full' rule (every tile powered, zero leaks) via
 * constraint propagation + branch and bound. Returns { cost, assignment, exact, solutions }.
 */
export function solveFull(board, tiles = board.tiles, { nodeLimit = 200000 } = {}) {
  const n = board.size, N = n * n;
  const base = board.sol;
  // domains: list of [mask, cost]
  const dom0 = [];
  for (let i = 0; i < N; i++) {
    let opts;
    if (board.fixed[i]) opts = [[tiles[i], 0]];
    else opts = orientations(base[i]).map((m) => [m, turnCost(tiles[i], m)]);
    opts = opts.filter(([m]) => { for (let d = 0; d < 4; d++) if ((m >> d) & 1 && neighbor(n, i, d) < 0) return false; return true; });
    opts.sort((a, b) => a[1] - b[1]);
    dom0.push(opts);
  }
  const isEnd = base.map((m) => popcount(m) === 1);
  let best = Infinity, bestAssign = null, nodes = 0, aborted = false, solutions = 0;

  function propagate(dom) {
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < N; i++) {
        const di = dom[i];
        for (let d = 0; d < 4; d++) {
          const j = neighbor(n, i, d);
          if (j < 0) continue;
          let allOpen = true, allClosed = true;
          for (const [m] of di) { if ((m >> d) & 1) allClosed = false; else allOpen = false; }
          const od = opp(d);
          const dj = dom[j];
          let nd = dj;
          if (allOpen) nd = dj.filter(([m]) => (m >> od) & 1);
          else if (allClosed) nd = dj.filter(([m]) => !((m >> od) & 1));
          if (N > 2 && isEnd[i] && isEnd[j]) nd = nd.filter(([m]) => !((m >> od) & 1));
          if (nd.length !== dj.length) { dom[j] = nd; changed = true; if (!nd.length) return false; }
        }
      }
    }
    return true;
  }
  function closedComponent(dom) {
    // components over definitely-open edges; a component with no undecided/open frontier and size < N is dead
    const comp = new Int32Array(N).fill(-1);
    for (let s = 0; s < N; s++) {
      if (comp[s] >= 0) continue;
      const stack = [s]; comp[s] = s; let size = 0, open = false;
      while (stack.length) {
        const i = stack.pop(); size++;
        for (let d = 0; d < 4; d++) {
          let allOpen = true, allClosed = true;
          for (const [m] of dom[i]) { if ((m >> d) & 1) allClosed = false; else allOpen = false; }
          if (allClosed) continue;
          if (!allOpen) { open = true; continue; }
          const j = neighbor(n, i, d);
          if (j < 0) continue;
          if (comp[j] < 0) { comp[j] = s; stack.push(j); }
        }
      }
      if (!open && size < N) return true;
    }
    return false;
  }
  function connectedTree(assign) {
    const b = { size: n, source: board.source, gen: board.gen };
    const p = power(b, assign);
    return p.count === N && p.leaks.length === 0;
  }
  function dfs(dom) {
    if (aborted) return;
    if (++nodes > nodeLimit) { aborted = true; return; }
    if (!propagate(dom)) return;
    let lb = 0, pick = -1, pickSize = 99;
    for (let i = 0; i < N; i++) {
      lb += dom[i][0][1] === undefined ? 0 : Math.min(...dom[i].map((o) => o[1]));
      if (dom[i].length > 1 && dom[i].length < pickSize) { pick = i; pickSize = dom[i].length; }
    }
    if (lb > best) return;
    if (closedComponent(dom)) return;
    if (pick < 0) {
      const assign = dom.map((o) => o[0][0]);
      if (!connectedTree(assign)) return;
      solutions++;
      if (lb < best) { best = lb; bestAssign = assign; }
      return;
    }
    for (const opt of dom[pick]) {
      const nd = dom.slice(); nd[pick] = [opt];
      dfs(nd);
    }
  }
  dfs(dom0.slice());
  if (!bestAssign) {
    // fall back to the generated solution (always valid)
    let c = 0; for (let i = 0; i < N; i++) c += board.fixed[i] ? 0 : turnCost(tiles[i], base[i]);
    return { cost: c, assignment: base.slice(), exact: false, solutions };
  }
  return { cost: best, assignment: bestAssign, exact: !aborted, solutions };
}

export function minMoves(board, tiles = board.tiles, rule = board.rule) {
  if (rule === 'full') return solveFull(board, tiles).cost;
  const g = minMovesGenerator(board, tiles);
  if (g.exact) return g.cost;
  // walk revisited a cell (very rare): use the generated tree's route as a safe upper bound
  return routeCostOnTree(board, tiles);
}

/** cost to orient only the tree path source->generator as in the generated solution (upper bound) */
export function routeCostOnTree(board, tiles = board.tiles) {
  const n = board.size, N = n * n;
  const prev = new Int32Array(N).fill(-1); prev[board.source] = board.source;
  const q = [board.source];
  while (q.length) { const i = q.shift(); for (let d = 0; d < 4; d++) if ((board.sol[i] >> d) & 1) { const j = neighbor(n, i, d); if (j >= 0 && prev[j] < 0) { prev[j] = i; q.push(j); } } }
  let c = 0; for (let i = board.gen; i !== board.source; i = prev[i]) if (!board.fixed[i]) c += turnCost(tiles[i], board.sol[i]);
  return c;
}

/** scramble rotations until the board is not already solved and needs a decent number of moves */
export function scramble(board, rng, { minRequired } = {}) {
  const n = board.size, N = n * n;
  const need = minRequired ?? Math.max(3, Math.ceil(n * (board.rule === 'full' ? 2 : 1)));
  let tiles = null, min = 0;
  for (let attempt = 0; attempt < 60; attempt++) {
    tiles = board.sol.map((m, i) => (board.fixed[i] ? m : rotate(m, rng.int(0, 3))));
    if (goalMet(board, tiles)) continue;
    min = minMoves(board, tiles);
    if (min >= need || attempt > 50) break;
  }
  if (goalMet(board, tiles)) { // pathological tiny boards: force a wrong turn somewhere
    for (let i = 0; i < N; i++) if (!board.fixed[i] && orientations(board.sol[i]).length > 1) { tiles[i] = rotCW(tiles[i]); if (!goalMet(board, tiles)) break; }
    min = minMoves(board, tiles);
  }
  return { tiles, min };
}

/** build a board: spanning tree, generator in the middle, power source on a far leaf */
export function generateCircuit({ size, rule = 'generator' }, rng) {
  const n = size, N = n * n;
  const need = rule === 'full' ? 2 * n : Math.ceil(n * 1.4);
  let best = null;
  for (let attempt = 0; attempt < 12; attempt++) {
    const sol = spanningTree(n, rng);
    const gen = ((n / 2) | 0) * n + ((n / 2) | 0);
    const gx = gen % n, gy = (gen / n) | 0;
    // tree distance from generator
    const dist = new Int32Array(N).fill(-1); dist[gen] = 0;
    const q = [gen];
    while (q.length) { const i = q.shift(); for (let d = 0; d < 4; d++) if ((sol[i] >> d) & 1) { const j = neighbor(n, i, d); if (dist[j] < 0) { dist[j] = dist[i] + 1; q.push(j); } } }
    const leaves = [];
    for (let i = 0; i < N; i++) if (i !== gen && popcount(sol[i]) === 1) leaves.push(i);
    // far away on the grid (corner-ish) and on the tree
    const score = (i) => (Math.abs((i % n) - gx) + Math.abs(((i / n) | 0) - gy)) * 3 + dist[i];
    const top = Math.max(...leaves.map(score));
    const source = rng.pick(leaves.filter((i) => score(i) >= top - 2));
    const fixed = new Array(N).fill(false); fixed[source] = true; fixed[gen] = true;
    const board = { size: n, sol, gen, source, fixed, rule, tiles: sol.slice() };
    const { tiles, min } = scramble(board, rng, { minRequired: need });
    board.tiles = tiles; board.minMoves = min;
    if (!best || min > best.minMoves) best = board;
    if (min >= need) break;
  }
  return best;
}

/** a hint: one tile that is wrong for the cheapest solution from the current state */
export function findHint(board, tiles = board.tiles, rule = board.rule) {
  if (rule === 'full') {
    const s = solveFull(board, tiles);
    for (let i = 0; i < tiles.length; i++) {
      if (s.assignment[i] !== tiles[i]) return { i, cw: cwTurns(tiles[i], s.assignment[i]), target: s.assignment[i] };
    }
    return null;
  }
  const g = minMovesGenerator(board, tiles);
  for (const { i, s, t } of g.path) {
    if (board.fixed[i]) continue;
    const need = (1 << s) | (1 << t);
    if ((tiles[i] & need) === need) continue;
    let bestK = -1;
    for (let k = 0; k < 4; k++) if ((rotate(tiles[i], k) & need) === need && (bestK < 0 || Math.min(k, 4 - k) < Math.min(bestK, 4 - bestK))) bestK = k;
    if (bestK >= 0) return { i, cw: bestK, target: rotate(tiles[i], bestK) };
  }
  return null;
}
