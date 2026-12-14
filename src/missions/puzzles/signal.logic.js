// Signal Lost (Level 5) — pure, DOM-free wave maths.
//
// A target transmission is a sum of K sine bands  a·sin(2π f x + φ)  on x ∈ [0,1).
// Every control is discrete (integer frequency, 15° phase steps, 0.25 amplitude
// steps) and the target is built on the same grid, so an exact 100 % match always
// exists. Interference is only ever added to what is DISPLAYED; scoring always
// compares against the clean target.

export const N = 256;              // samples per window (exact orthogonality for f < 128)
export const PHASE_STEPS = 24;     // 15° per step
export const PHASE_DEG = 360 / PHASE_STEPS;
export const AMP_STEPS = [0.25, 0.5, 0.75, 1];
export const BAND_AMPS = [1, 0.75, 0.55, 0.4, 0.3]; // fixed band strengths (Normal/Hard)
const TAU = Math.PI * 2;

const BASE = {
  normal: {
    rounds: [2, 3], fMax: 8, threshold: 0.92, hold: 1.5, roundTime: [75, 95],
    noise: 0, ghosts: 0, glitch: 0, spectrum: 'clean', ampControl: false, driftEvery: 0,
  },
  hard: {
    rounds: [2, 3, 4], fMax: 10, threshold: 0.94, hold: 1.5, roundTime: [70, 85, 105],
    noise: 0.1, ghosts: 2, glitch: 0.35, spectrum: 'noisy', ampControl: false, driftEvery: 0,
  },
  insane: {
    rounds: [3, 4, 5], fMax: 12, threshold: 0.95, hold: 1.5, roundTime: [110, 130, 150],
    noise: 0.2, ghosts: 3, glitch: 0.7, spectrum: 'none', ampControl: true, driftEvery: 7,
  },
};

export function getParams(difficulty = 'hard', variant = 'standard') {
  const d = BASE[difficulty] ? difficulty : 'hard';
  const b = BASE[d];
  if (variant !== 'final') return { ...b, difficulty: d, variant: 'standard' };
  return {
    ...b, difficulty: d, variant: 'final',
    rounds: [5], fMax: Math.max(10, b.fMax), roundTime: [d === 'insane' ? 170 : 150],
    noise: Math.max(0.12, b.noise), ghosts: Math.max(2, b.ghosts), glitch: Math.max(0.4, b.glitch),
    spectrum: d === 'insane' ? 'none' : 'noisy',
  };
}

export const PARAMS = {
  normal: getParams('normal'), hard: getParams('hard'), insane: getParams('insane'),
  final: { normal: getParams('normal', 'final'), hard: getParams('hard', 'final'), insane: getParams('insane', 'final') },
};

/** Generate the target bands for a round with K bands. */
export function generateTarget(K, P, rng) {
  const freqs = rng.shuffle(Array.from({ length: P.fMax }, (_, i) => i + 1)).slice(0, K);
  return freqs.map((f, i) => ({
    f,
    p: rng.int(0, PHASE_STEPS - 1),
    a: P.ampControl ? rng.pick(AMP_STEPS) : BAND_AMPS[i],
  }));
}

/** Initial player controls for a round: wrong frequencies, phase 0. */
export function initialBands(target, P, rng) {
  return target.map((tb, i) => {
    let f = rng.int(1, P.fMax);
    if (f === tb.f) f = (f % P.fMax) + 1;
    return { f, p: 0, a: P.ampControl ? 0.5 : BAND_AMPS[i] };
  });
}

/** Sample a set of bands into a Float32Array (length N). */
export function sample(bands, out = new Float32Array(N)) {
  out.fill(0);
  for (const b of bands) {
    if (!b.a) continue;
    const ph = (b.p * TAU) / PHASE_STEPS;
    for (let i = 0; i < N; i++) out[i] += b.a * Math.sin((TAU * b.f * i) / N + ph);
  }
  return out;
}

/** Similarity 2<P,T>/(|P|²+|T|²), clamped to [0,1]. 1 = identical. */
export function matchSamples(p, t) {
  let pt = 0, pp = 0, tt = 0;
  for (let i = 0; i < N; i++) { pt += p[i] * t[i]; pp += p[i] * p[i]; tt += t[i] * t[i]; }
  if (pp + tt === 0) return 1;
  return Math.max(0, (2 * pt) / (pp + tt));
}

export const match = (bands, target) => matchSamples(sample(bands), sample(target));

/** Complex projection of a sampled signal at integer frequency f → { amp, phaseDeg }. */
export function project(sig, f) {
  let re = 0, im = 0;
  for (let i = 0; i < N; i++) {
    const a = (TAU * f * i) / N;
    re += sig[i] * Math.cos(a); im += sig[i] * Math.sin(a);
  }
  // sig = A sin(θ+φ) = A(sinθ cosφ + cosθ sinφ)  → im = A N/2 cosφ, re = A N/2 sinφ
  const amp = (2 / N) * Math.hypot(re, im);
  const ph = Math.atan2(re, im);
  return { amp, phaseDeg: ((ph * 180) / Math.PI + 360) % 360 };
}

/** Spectrum magnitudes for f = 1..fMax (index f). */
export function spectrum(sig, fMax) {
  const out = new Float32Array(fMax + 1);
  for (let f = 1; f <= fMax; f++) out[f] = project(sig, f).amp;
  return out;
}

const bandErr = (pb, tb) => {
  if (!pb && !tb) return 0;
  if (!pb) return tb.a * tb.a;
  if (!tb) return pb.a * pb.a;
  if (pb.f !== tb.f) return pb.a * pb.a + tb.a * tb.a;
  const d = ((pb.p - tb.p) * TAU) / PHASE_STEPS;
  return pb.a * pb.a + tb.a * tb.a - 2 * pb.a * tb.a * Math.cos(d);
};

function permutations(n) {
  const out = [];
  const rec = (arr, rest) => { if (!rest.length) { out.push(arr); return; } rest.forEach((v, i) => rec([...arr, v], [...rest.slice(0, i), ...rest.slice(i + 1)])); };
  rec([], Array.from({ length: n }, (_, i) => i));
  return out;
}

/** Best pairing of player bands to target bands (min total error). */
export function assign(bands, target) {
  let best = null, bestCost = Infinity;
  for (const perm of permutations(target.length)) {
    let c = 0;
    for (let i = 0; i < bands.length; i++) c += bandErr(bands[i], target[perm[i]]);
    if (c < bestCost) { bestCost = c; best = perm; }
  }
  return best;
}

/** Signed shortest phase difference target - player, in steps (-12..12]. */
export const phaseDelta = (from, to) => {
  let d = (((to - from) % PHASE_STEPS) + PHASE_STEPS) % PHASE_STEPS;
  if (d > PHASE_STEPS / 2) d -= PHASE_STEPS;
  return d;
};

/**
 * Diagnose the worst band: { band, issue: 'freq'|'phase'|'amp'|null, dir, amount }.
 */
export function diagnose(bands, target) {
  const perm = assign(bands, target);
  let worst = -1, worstErr = 1e-9;
  bands.forEach((b, i) => { const e = bandErr(b, target[perm[i]]); if (e > worstErr + 1e-9) { worstErr = e; worst = i; } });
  if (worst < 0) return { band: -1, issue: null };
  const b = bands[worst], tb = target[perm[worst]];
  if (b.f !== tb.f) {
    // aim for the nearest target frequency nobody has claimed yet
    const claimed = new Set(bands.filter((q, i) => i !== worst && q.f === target[perm[i]].f).map((q) => q.f));
    const free = target.filter((q) => !claimed.has(q.f));
    const goal = free.length ? free.reduce((m, q) => (Math.abs(q.f - b.f) < Math.abs(m.f - b.f) ? q : m)) : tb;
    return { band: worst, issue: 'freq', dir: goal.f > b.f ? 'up' : 'down', amount: Math.abs(goal.f - b.f) };
  }
  const dp = phaseDelta(b.p, tb.p);
  const ampErr = (b.a - tb.a) ** 2;
  const phErr = bandErr(b, tb) - ampErr;
  if (dp !== 0 && phErr >= ampErr) return { band: worst, issue: 'phase', dir: dp > 0 ? 'up' : 'down', amount: Math.abs(dp) * PHASE_DEG };
  return { band: worst, issue: 'amp', dir: tb.a > b.a ? 'up' : 'down', amount: Math.abs(tb.a - b.a) };
}

export function hintText(bands, target, P) {
  const d = diagnose(bands, target);
  if (d.issue === null) return 'Every band is locked on. Hold steady until the lock bar fills.';
  const n = `Band ${d.band + 1}`;
  if (d.issue === 'freq') {
    const far = d.amount >= 3 ? 'a lot' : d.amount === 2 ? 'two steps' : 'one step';
    const tip = P.spectrum === 'none' ? ' Use SOLO: a dashed ghost appears when the band sits on a real carrier.' : ' Match it to a steady spectrum peak of the same height.';
    return `${n} is on the wrong frequency — go ${d.dir === 'up' ? 'higher' : 'lower'} (${far}).${tip}`;
  }
  if (d.issue === 'phase') return `${n} has the right frequency but its phase is off by ~${Math.round(d.amount)}° — ${d.dir === 'up' ? 'increase' : 'decrease'} the phase.`;
  return `${n} is aligned but ${d.dir === 'up' ? 'too weak — raise' : 'too strong — lower'} its amplitude.`;
}

/**
 * The exact slider settings that reproduce the target (debug / tests). Band i owns
 * target band i: on Normal/Hard band strengths are fixed per band and match the
 * target's i-th strength; on Insane any pairing works.
 */
export const solution = (target) => target.map((b) => ({ f: b.f, p: b.p, a: b.a }));

/** Insane drift: one band's phase slips one step. Stays on the slider grid. */
export function drift(target, rng) {
  const i = rng.int(0, target.length - 1);
  const dir = rng.chance(0.5) ? 1 : -1;
  return {
    band: i, dir,
    target: target.map((b, k) => (k === i ? { ...b, p: (b.p + dir + PHASE_STEPS) % PHASE_STEPS } : b)),
  };
}

/**
 * Interference model: ghost carriers on integer frequencies that are NOT real bands
 * (they breathe in and out, unlike the steady real peaks).
 */
export function makeGhosts(target, P, rng) {
  const real = new Set(target.map((b) => b.f));
  const pool = Array.from({ length: P.fMax }, (_, i) => i + 1).filter((f) => !real.has(f));
  return rng.shuffle(pool).slice(0, P.ghosts).map((f) => ({
    f, a: rng.range(0.25, 0.55), w: rng.range(0.6, 1.6), ph: rng.range(0, TAU), p: rng.range(0, TAU),
  }));
}

/** Displayed (corrupted) target at time `time`. noiseFn() → uniform [0,1). */
export function displayed(clean, ghosts, P, time, noiseFn, glitch, out = new Float32Array(N)) {
  for (let i = 0; i < N; i++) out[i] = clean[i];
  for (const g of ghosts) {
    const a = g.a * (0.5 + 0.5 * Math.sin(time * g.w + g.ph));
    for (let i = 0; i < N; i++) out[i] += a * Math.sin((TAU * g.f * i) / N + g.p + time * 0.7);
  }
  if (P.noise) for (let i = 0; i < N; i++) out[i] += (noiseFn() - 0.5) * 2 * P.noise;
  if (glitch) {
    const s = Math.floor(glitch.at * N), e = Math.min(N, s + Math.floor(glitch.len * N));
    for (let i = s; i < e; i++) out[i] = glitch.kind === 'drop' ? out[i] * 0.1 : out[i] + (i % 4 < 2 ? glitch.amp : -glitch.amp);
  }
  return out;
}
