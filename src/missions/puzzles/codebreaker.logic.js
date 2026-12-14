// Codebreaker (Level 3 "The Airlock") — pure generator + solver. No DOM, Node-importable.
//
// The secret code uses UNIQUE digits (0-9, no repeats). Clues are small JSON objects
// ({ type, ...params }) evaluated by checkClue(); the generator brute-forces the whole
// search space with bitsets to guarantee exactly one solution and that the chosen clue
// set is (near-)minimal, so the player has to visit (almost) every terminal.

export const PARAMS = {
  normal: { length: 4, minClues: 4, maxClues: 4, extraClues: 1, attempts: 5, time: 240, feedback: 'full', damage: 5 },
  hard: { length: 5, minClues: 5, maxClues: 6, extraClues: 0, attempts: 3, time: 170, feedback: 'bulls', damage: 8 },
  insane: { length: 6, minClues: 6, maxClues: 7, extraClues: 0, attempts: 2, time: 120, feedback: 'none', damage: 12 },
};

export const ROOM = 'navigation';

// ---------------------------------------------------------------- search space
const SPACES = new Map();
/** every code of length L with unique digits, flattened; plus a digit-presence bitmask per code */
export function codeSpace(L) {
  if (SPACES.has(L)) return SPACES.get(L);
  const codes = [];
  const cur = [];
  const used = new Array(10).fill(false);
  (function rec() {
    if (cur.length === L) { codes.push(cur.slice()); return; }
    for (let d = 0; d < 10; d++) if (!used[d]) { used[d] = true; cur.push(d); rec(); cur.pop(); used[d] = false; }
  })();
  const count = codes.length;
  const data = new Uint8Array(count * L);
  const masks = new Uint16Array(count);
  codes.forEach((c, k) => { c.forEach((d, i) => { data[k * L + i] = d; masks[k] |= 1 << d; }); });
  const sp = { L, count, data, masks, words: Math.ceil(count / 32) };
  SPACES.set(L, sp);
  return sp;
}

// ---------------------------------------------------------------- clue semantics
const PRIMES = new Set([2, 3, 5, 7]);
const isEven = (d) => d % 2 === 0;

/** evaluate a clue on the code stored at data[off .. off+L) whose digit mask is `mask` */
function check(c, data, off, L, mask) {
  switch (c.type) {
    case 'probe': {
      let bulls = 0, common = 0;
      for (let i = 0; i < L; i++) {
        const g = c.guess[i];
        if (data[off + i] === g) bulls++;
        if (mask & (1 << g)) common++;
      }
      return bulls === c.bulls && common - bulls === c.cows;
    }
    case 'sum2': return data[off + c.i] + data[off + c.j] === c.s;
    case 'diff2': return data[off + c.i] - data[off + c.j] === c.d;
    case 'order': return data[off + c.i] > data[off + c.j];
    case 'evenCount': { let n = 0; for (let i = 0; i < L; i++) if (isEven(data[off + i])) n++; return n === c.k; }
    case 'sameParity': return (isEven(data[off + c.i]) === isEven(data[off + c.j])) === c.same;
    case 'absent': return c.digits.every((d) => !(mask & (1 << d)));
    case 'total': { let s = 0; for (let i = 0; i < L; i++) s += data[off + i]; return s === c.s; }
    case 'consec': return Math.abs(data[off + c.i] - data[off + c.j]) === 1;
    case 'maxAt': { let m = -1, at = -1; for (let i = 0; i < L; i++) if (data[off + i] > m) { m = data[off + i]; at = i; } return at === c.i; }
    case 'minAt': { let m = 99, at = -1; for (let i = 0; i < L; i++) if (data[off + i] < m) { m = data[off + i]; at = i; } return at === c.i; }
    case 'oneOf': { let n = 0; for (const d of c.digits) if (mask & (1 << d)) n++; return n === c.n; }
    case 'double': return data[off + c.i] === 2 * data[off + c.j];
    case 'primeCount': { let n = 0; for (let i = 0; i < L; i++) if (PRIMES.has(data[off + i])) n++; return n === c.k; }
    case 'sumGt': return data[off + c.i] + data[off + c.j] > data[off + c.k] + data[off + c.m];
    default: throw new Error('unknown clue type ' + c.type);
  }
}

const maskOf = (code) => code.reduce((m, d) => m | (1 << d), 0);
/** does `code` (array of digits) satisfy clue `c`? */
export function checkClue(c, code) { return check(c, code, 0, code.length, maskOf(code)); }

/** Mastermind feedback: bulls = right digit right slot, cows = right digit wrong slot */
export function feedback(guess, code) {
  let bulls = 0, common = 0;
  const m = maskOf(code);
  for (let i = 0; i < code.length; i++) {
    if (guess[i] === code[i]) bulls++;
  }
  const seen = new Set();
  for (const g of guess) if (!seen.has(g)) { seen.add(g); if (m & (1 << g)) common++; }
  return { bulls, cows: common - bulls };
}

// ---------------------------------------------------------------- bitsets
function bitsetFor(c, sp) {
  const bits = new Uint32Array(sp.words);
  const { L, data, masks, count } = sp;
  for (let k = 0; k < count; k++) if (check(c, data, k * L, L, masks[k])) bits[k >>> 5] |= 1 << (k & 31);
  return bits;
}
function popcount(bits) {
  let n = 0;
  for (let w = 0; w < bits.length; w++) { let v = bits[w]; v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); n += (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; }
  return n;
}
function andAll(list, words, count = words * 32) {
  const out = new Uint32Array(words).fill(0xffffffff);
  const tail = words * 32 - count;
  if (tail > 0) out[words - 1] = 0xffffffff >>> tail;
  for (const b of list) for (let w = 0; w < words; w++) out[w] &= b[w];
  return out;
}
function andInto(a, b) { const out = new Uint32Array(a.length); for (let w = 0; w < a.length; w++) out[w] = a[w] & b[w]; return out; }
function countAnd(list, words, limit = Infinity) {
  // popcount of the intersection, early-out above `limit`
  let n = 0;
  for (let w = 0; w < words; w++) {
    let v = 0xffffffff;
    for (const b of list) v &= b[w];
    if (v) { v -= (v >>> 1) & 0x55555555; v = (v & 0x33333333) + ((v >>> 2) & 0x33333333); n += (((v + (v >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24; if (n > limit) return n; }
  }
  return n;
}
/** per-slot 10-bit masks of digits that occur among the codes in `bits` */
function slotMasksOf(bits, sp) {
  const out = new Array(sp.L).fill(0);
  const { L, data } = sp;
  for (let w = 0; w < bits.length; w++) {
    let v = bits[w];
    while (v) {
      const t = v & -v; const k = (w << 5) + (31 - Math.clz32(t)); v ^= t;
      for (let i = 0; i < L; i++) out[i] |= 1 << data[k * L + i];
    }
  }
  return out;
}
function codesOf(bits, sp, max = Infinity) {
  const out = [];
  for (let w = 0; w < bits.length && out.length < max; w++) {
    let v = bits[w];
    while (v && out.length < max) {
      const t = v & -v; const k = (w << 5) + (31 - Math.clz32(t)); v ^= t;
      out.push(Array.from(sp.data.subarray(k * sp.L, k * sp.L + sp.L)));
    }
  }
  return out;
}

/** brute-force solver: every code of length L satisfying all clues */
export function solve(clues, L) {
  const sp = codeSpace(L);
  const out = [];
  for (let k = 0; k < sp.count; k++) {
    const off = k * L;
    if (clues.every((c) => check(c, sp.data, off, L, sp.masks[k]))) out.push(Array.from(sp.data.subarray(off, off + L)));
  }
  return out;
}
export function countSolutions(clues, L) {
  const sp = codeSpace(L);
  return popcount(andAll(clues.map((c) => bitsetFor(c, sp)), sp.words, sp.count));
}

// ---------------------------------------------------------------- clue pool
function randomGuess(L, rng) { return rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, L); }

function buildPool(code, rng) {
  const L = code.length;
  const pool = [];
  const pairs = [];
  for (let i = 0; i < L; i++) for (let j = 0; j < L; j++) if (i !== j) pairs.push([i, j]);
  // probes: mostly 1-2 hits, never all digits
  let tries = 0, probes = 0;
  while (probes < 14 && tries++ < 200) {
    const g = randomGuess(L, rng);
    const fb = feedback(g, code);
    const hits = fb.bulls + fb.cows;
    if (hits === 0 && !rng.chance(0.25)) continue;
    if (hits >= L - 1 || fb.bulls === L) continue;
    pool.push({ type: 'probe', guess: g, bulls: fb.bulls, cows: fb.cows });
    probes++;
  }
  for (const [i, j] of rng.shuffle(pairs).slice(0, 6)) if (i < j) pool.push({ type: 'sum2', i, j, s: code[i] + code[j] });
  for (const [i, j] of rng.shuffle(pairs).slice(0, 6)) if (code[i] > code[j]) pool.push({ type: 'diff2', i, j, d: code[i] - code[j] });
  for (const [i, j] of rng.shuffle(pairs).slice(0, 6)) if (code[i] > code[j]) pool.push({ type: 'order', i, j });
  for (const [i, j] of rng.shuffle(pairs).slice(0, 4)) if (i < j) pool.push({ type: 'sameParity', i, j, same: isEven(code[i]) === isEven(code[j]) });
  for (const [i, j] of pairs) if (i < j && Math.abs(code[i] - code[j]) === 1) pool.push({ type: 'consec', i, j });
  for (const [i, j] of pairs) if (code[j] > 0 && code[i] === 2 * code[j]) pool.push({ type: 'double', i, j });
  pool.push({ type: 'evenCount', k: code.filter(isEven).length });
  pool.push({ type: 'primeCount', k: code.filter((d) => PRIMES.has(d)).length });
  pool.push({ type: 'total', s: code.reduce((a, b) => a + b, 0) });
  pool.push({ type: rng.chance(0.5) ? 'maxAt' : 'minAt', i: 0 });
  pool[pool.length - 1].i = pool[pool.length - 1].type === 'maxAt' ? code.indexOf(Math.max(...code)) : code.indexOf(Math.min(...code));
  const missing = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => !code.includes(d));
  for (let n = 0; n < 2; n++) pool.push({ type: 'absent', digits: rng.shuffle(missing).slice(0, rng.int(2, 3)).sort((a, b) => a - b) });
  for (let n = 0; n < 3; n++) {
    const pick = rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 3).sort((a, b) => a - b);
    const hit = pick.filter((d) => code.includes(d)).length;
    if (hit >= 1 && hit <= 2) pool.push({ type: 'oneOf', digits: pick, n: hit });
  }
  if (L >= 4) {
    for (let n = 0; n < 3; n++) {
      const [i, j, k, m] = rng.shuffle([...Array(L).keys()]).slice(0, 4);
      const a = code[i] + code[j], b = code[k] + code[m];
      if (a > b) pool.push({ type: 'sumGt', i, j, k, m });
      else if (b > a) pool.push({ type: 'sumGt', i: k, j: m, k: i, m: j });
    }
  }
  return pool;
}

// ---------------------------------------------------------------- generator
const ALL10 = 0x3ff;
const bitCount10 = (m) => { let n = 0; for (let d = 0; d < 10; d++) if (m & (1 << d)) n++; return n; };

/**
 * Generate { code, clues } for params. Clues are in terminal order and carry `label` + `text`.
 * Guarantees: exactly one code fits; with extraClues=0 the set is minimal (every clue needed);
 * no clue alone pins any slot to < 2 digits; no subset of <= 3 clues suffices.
 */
export function generateCase(params, rng) {
  const L = params.length;
  const sp = codeSpace(L);
  for (let attempt = 0; attempt < 400; attempt++) {
    const code = rng.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, L);
    const raw = buildPool(code, rng);
    // filter out clues that are too revealing on their own
    const pool = [];
    for (const c of raw) {
      const bits = bitsetFor(c, sp);
      const n = popcount(bits);
      if (n > sp.count * 0.9) continue; // useless
      const sm = slotMasksOf(bits, sp);
      if (sm.some((m) => bitCount10(m) < 3)) continue;
      pool.push({ c, bits, n });
    }
    const target = rng.int(params.minClues, params.maxClues);
    const picked = greedy(pool, target, sp, rng);
    if (!picked) continue;
    // minimise
    let chosen = picked.slice();
    for (const p of rng.shuffle(picked)) {
      const rest = chosen.filter((q) => q !== p);
      if (countAnd(rest.map((q) => q.bits), sp.words, 1) === 1) chosen = rest;
    }
    if (chosen.length < params.minClues || chosen.length > params.maxClues) continue;
    const probes = chosen.filter((p) => p.c.type === 'probe').length;
    const types = new Set(chosen.map((p) => (p.c.type === 'probe' ? 'probe' : p.c.type)));
    if (probes < 1 || probes > Math.ceil(chosen.length / 2) || types.size < 3) continue;
    // optional redundant clue (gentler Normal)
    for (let e = 0; e < (params.extraClues || 0); e++) {
      const extra = rng.shuffle(pool.filter((p) => !chosen.includes(p) && p.c.type !== 'probe' && !chosen.some((q) => q.c.type === p.c.type)))[0];
      if (extra) chosen = chosen.concat(extra);
    }
    if (chosen.length < params.minClues + (params.extraClues || 0)) continue;
    if (!subsetsInsufficient(chosen.map((p) => p.bits), sp.words, Math.max(3, chosen.length - 1 - (params.extraClues || 0)))) continue;
    const clues = finalise(rng.shuffle(chosen).map((p) => ({ ...p.c })), L);
    return { code, clues };
  }
  throw new Error('codebreaker: generator failed');
}

function greedy(pool, target, sp, rng) {
  let cur = new Uint32Array(sp.words).fill(0xffffffff);
  // clear bits beyond count
  const extra = sp.words * 32 - sp.count;
  if (extra) cur[sp.words - 1] = 0xffffffff >>> extra;
  let curN = sp.count;
  const chosen = [];
  const used = new Set();
  while (curN > 1 && chosen.length < target + 4) {
    const remaining = Math.max(1, target - chosen.length);
    const desired = Math.exp((Math.log(curN) * (remaining - 1)) / remaining);
    const sample = rng.shuffle(pool.filter((p) => !used.has(p))).slice(0, 14);
    let best = null, bestScore = Infinity, bestBits = null, bestN = 0;
    for (const p of sample) {
      const nb = andInto(cur, p.bits);
      const n = popcount(nb);
      if (n >= curN) continue;
      let score = Math.abs(Math.log(n) - Math.log(desired));
      const sameType = chosen.filter((q) => q.c.type === p.c.type).length;
      score += sameType * (p.c.type === 'probe' ? 0.35 : 0.9);
      if (score < bestScore) { best = p; bestScore = score; bestBits = nb; bestN = n; }
    }
    if (!best) return null;
    chosen.push(best); used.add(best); cur = bestBits; curN = bestN;
  }
  return curN === 1 ? chosen : null;
}

/** true if every subset of size <= maxSize leaves more than one code */
function subsetsInsufficient(bitsList, words, maxSize) {
  const n = bitsList.length;
  for (let m = 1; m < 1 << n; m++) {
    let size = 0; for (let i = 0; i < n; i++) if (m & (1 << i)) size++;
    if (size > maxSize || size === n) continue;
    const sub = bitsList.filter((_, i) => m & (1 << i));
    if (countAnd(sub, words, 1) <= 1) return false;
  }
  return true;
}

// ---------------------------------------------------------------- text
const LABELS = {
  sum2: 'Checksum log', total: 'Checksum log', diff2: 'Offset log', order: 'Sequencer log', sumGt: 'Sequencer log',
  evenCount: 'Parity log', sameParity: 'Parity log', absent: 'Purge log', oneOf: 'Fragment log',
  consec: 'Pattern log', double: 'Pattern log', maxAt: 'Peak log', minAt: 'Peak log', primeCount: 'Pattern log',
};
const slot = (i) => `slot ${i + 1}`;
const list = (ds) => (ds.length === 2 ? `${ds[0]} and ${ds[1]}` : ds.slice(0, -1).join(', ') + ' and ' + ds[ds.length - 1]);
const word = (n) => ['zero', 'one', 'two', 'three', 'four', 'five', 'six'][n] ?? String(n);

export function clueText(c) {
  switch (c.type) {
    case 'probe': return `Test code ${c.guess.join(' ')} → ${c.bulls} LOCKED · ${c.cows} DRIFTING.`;
    case 'sum2': return `The digits in ${slot(c.i)} and ${slot(c.j)} add up to ${c.s}.`;
    case 'diff2': return `${slot(c.i)[0].toUpperCase() + slot(c.i).slice(1)} is exactly ${c.d} higher than ${slot(c.j)}.`;
    case 'order': return `${slot(c.i)[0].toUpperCase() + slot(c.i).slice(1)} holds a larger digit than ${slot(c.j)}.`;
    case 'evenCount': return `Exactly ${word(c.k)} of the code's digits ${c.k === 1 ? 'is' : 'are'} even (0 counts as even).`;
    case 'sameParity': return `${slot(c.i)[0].toUpperCase() + slot(c.i).slice(1)} and ${slot(c.j)} are ${c.same ? 'both odd or both even' : 'one odd, one even'}.`;
    case 'absent': return `Digits ${list(c.digits)} were purged — none of them appear in the code.`;
    case 'total': return `All the code's digits add up to ${c.s}.`;
    case 'consec': return `${slot(c.i)[0].toUpperCase() + slot(c.i).slice(1)} and ${slot(c.j)} hold neighbouring numbers (they differ by exactly 1).`;
    case 'double': return `${slot(c.i)[0].toUpperCase() + slot(c.i).slice(1)} is exactly double ${slot(c.j)}.`;
    case 'maxAt': return `The highest digit of the code sits in ${slot(c.i)}.`;
    case 'minAt': return `The lowest digit of the code sits in ${slot(c.i)}.`;
    case 'oneOf': return `Of the digits ${list(c.digits)}, exactly ${word(c.n)} ${c.n === 1 ? 'appears' : 'appear'} in the code.`;
    case 'primeCount': return `Exactly ${word(c.k)} of the digits ${c.k === 1 ? 'is a prime' : 'are primes'} (2, 3, 5, 7).`;
    case 'sumGt': return `${slot(c.i)[0].toUpperCase() + slot(c.i).slice(1)} + ${slot(c.j)} is greater than ${slot(c.k)} + ${slot(c.m)}.`;
    default: return '?';
  }
}

function finalise(clues, L) {
  let letter = 0;
  return clues.map((c, n) => {
    const label = c.type === 'probe' ? `Probe ${String.fromCharCode(65 + letter++)}` : LABELS[c.type];
    return { ...c, id: `cb-${n + 1}`, terminal: n + 1, label, text: clueText(c), L };
  });
}

// ---------------------------------------------------------------- world link
/** called by the game at level start; JSON-serialisable */
export function prepare(difficulty = 'hard', rng, variant = 'standard') {
  const params = PARAMS[difficulty] || PARAMS.hard;
  const { code, clues } = generateCase(params, rng);
  return {
    kind: 'codebreaker',
    difficulty: PARAMS[difficulty] ? difficulty : 'hard',
    variant,
    length: params.length,
    code,
    clues,
    collectibles: clues.map((c) => ({
      id: c.id,
      room: ROOM,
      title: `Terminal ${c.terminal} · ${c.label}`,
      text: c.text,
    })),
  };
}

// ---------------------------------------------------------------- mount data
/** which clue terminals are readable given ctx.data (exported for tests) */
export function readState(data, fallback) {
  let prepared = data && data.prepared;
  let collected = data && data.collected;
  if (!prepared || prepared.kind !== 'codebreaker' || !Array.isArray(prepared.clues)) {
    prepared = fallback();
    if (!Array.isArray(collected)) collected = prepared.collectibles.map((c) => c.id);
  }
  const have = new Set(Array.isArray(collected) ? collected : []);
  const read = prepared.clues.filter((c) => have.has(c.id));
  const missing = prepared.clues.filter((c) => !have.has(c.id)).map((c) => c.terminal);
  return { prepared, read, missing, isRead: (c) => have.has(c.id) };
}

// ---------------------------------------------------------------- hints
/**
 * Find one valid deduction step for the player.
 * @param {object[]} clues    clues the player has read
 * @param {number} L
 * @param {number[]} crossed  per slot, 10-bit mask of digits the player has crossed out
 * @param {number[]} code     the answer (only used to warn about wrongly crossed digits)
 * @param {number[]} missing  terminal numbers not read yet
 * @returns {{ kind, slot?, digit?, text }}
 */
export function findDeduction(clues, L, crossed = [], code = null, missing = []) {
  const sp = codeSpace(L);
  const bits = clues.map((c) => bitsetFor(c, sp));
  const all = andAll(bits, sp.words, sp.count);
  const possible = slotMasksOf(all, sp);
  const n = popcount(all);
  const cx = (i) => crossed[i] || 0;
  // 1) the player crossed out the real digit
  if (code) {
    for (let i = 0; i < L; i++) if (cx(i) & (1 << code[i])) {
      return { kind: 'warn', slot: i, digit: code[i], text: `Careful — you crossed out ${code[i]} in ${slot(i)}, but your clues don't rule that out. Re-check it.` };
    }
  }
  // candidate eliminations the player hasn't marked yet
  const todo = [];
  for (let i = 0; i < L; i++) for (let d = 0; d < 10; d++) if (!(possible[i] & (1 << d)) && !(cx(i) & (1 << d))) todo.push([i, d]);
  if (todo.length) {
    // 2) single-clue eliminations, preferring whole-digit removals
    const singles = bits.map((b) => slotMasksOf(b, sp));
    for (let k = 0; k < clues.length; k++) {
      for (const [i, d] of todo) if (!(singles[k][i] & (1 << d))) return { kind: 'single', slot: i, digit: d, text: explainSingle(clues[k], i, d, singles[k], L) };
    }
    // 3) two clues together
    for (let a = 0; a < clues.length; a++) for (let b = a + 1; b < clues.length; b++) {
      const sm = slotMasksOf(andInto(bits[a], bits[b]), sp);
      for (const [i, d] of todo) if (!(sm[i] & (1 << d))) {
        return { kind: 'pair', slot: i, digit: d, text: `Combine ${ref(clues[a])} with ${ref(clues[b])}: together they rule out ${d} in ${slot(i)}.` };
      }
    }
    const [i, d] = todo[0];
    return { kind: 'all', slot: i, digit: d, text: `Taking all your clues together, ${d} can't sit in ${slot(i)} — try each remaining digit there against every log.` };
  }
  if (n === 1) return { kind: 'done', text: 'Your grid already narrows it to a single code — read it off and transmit.' };
  if (missing.length) return { kind: 'missing', text: `Terminal ${missing[0]} hasn't been read yet — head back into the Security Chamber; the code isn't pinned down without it.` };
  return { kind: 'stuck', text: `${n} codes still fit. Try assuming a digit for one slot and see which clue breaks.` };
}
const ref = (c) => (c.label.startsWith('Probe') ? c.label : `the ${c.label} (terminal ${c.terminal})`);

function explainSingle(c, i, d, masks, L) {
  if (c.type === 'probe') {
    const hits = c.bulls + c.cows;
    if (hits === 0 && c.guess.includes(d)) return `${c.label} scored zero hits, so ${d} isn't in the code at all — cross it out everywhere.`;
    if (c.bulls === 0 && c.guess[i] === d) return `${c.label} tried ${d} in ${slot(i)} and got 0 LOCKED — so ${slot(i)} can't be ${d}.`;
    if (c.cows === 0 && c.guess.includes(d) && c.guess[i] !== d) return `${c.label} has 0 DRIFTING: any of its digits that are in the code sit exactly where the probe put them — so ${d} can't be in ${slot(i)}.`;
    return `${c.label} rules out ${d} in ${slot(i)}.`;
  }
  if (c.type === 'absent' && c.digits.includes(d)) return `The ${c.label} (terminal ${c.terminal}) says ${d} was purged — it isn't anywhere in the code.`;
  return `The ${c.label} (terminal ${c.terminal}) alone rules out ${d} in ${slot(i)}: "${c.text}"`;
}

export { slotMasksOf as _slotMasksOf, bitsetFor as _bitsetFor, andAll as _andAll, popcount as _popcount, subsetsInsufficient as _subsetsInsufficient };
