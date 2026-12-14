// Activate the Memory Core (Level 7 finale) — pure timing logic.
//
// Rings spin around the core; each has a notch. The core's beam points straight up
// (BEAM = -90°). A ring can be locked while its notch centre is within ±windowDeg
// of the beam. The notch is DRAWN exactly 2·windowDeg wide, so "the beam is inside
// the gap" is the honest rule. Rings are locked outermost → innermost.
// Angles are in degrees, time in seconds.

export const BEAM = -90;

const BASE = {
  normal: { rings: 3, windowDeg: 14, minWindowMs: 150, speed: [50, 85], reverse: 0.34, wobble: 0, missDamage: 5, unlockOnMiss: false, time: 75 },
  hard: { rings: 4, windowDeg: 10, minWindowMs: 110, speed: [65, 110], reverse: 0.5, wobble: 0.35, missDamage: 8, unlockOnMiss: true, time: 65 },
  insane: { rings: 5, windowDeg: 7.5, minWindowMs: 80, speed: [75, 130], reverse: 0.5, wobble: 0.6, missDamage: 12, unlockOnMiss: true, time: 60 },
};

export function getParams(difficulty = 'hard', variant = 'standard') {
  const d = BASE[difficulty] ? difficulty : 'hard';
  const b = BASE[d];
  if (variant !== 'final') return { ...b, difficulty: d, variant: 'standard' };
  return {
    ...b, difficulty: d, variant: 'final',
    rings: Math.min(5, b.rings + 1), windowDeg: b.windowDeg * 0.88, minWindowMs: Math.round(b.minWindowMs * 0.9),
    wobble: Math.max(0.3, b.wobble), time: b.time + 10,
  };
}

export const PARAMS = {
  normal: getParams('normal'), hard: getParams('hard'), insane: getParams('insane'),
  final: { normal: getParams('normal', 'final'), hard: getParams('hard', 'final'), insane: getParams('insane', 'final') },
};

/** wrap to (-180, 180] */
export const wrap = (a) => { a = ((a + 180) % 360 + 360) % 360 - 180; return a === -180 ? 180 : a; };

/** ring angle (notch centre) at time t */
export const ringAngle = (r, t) => r.a0 + r.w * t + r.A * Math.sin(r.nu * t + r.psi);
/** angular speed at time t (deg/s) */
export const ringSpeed = (r, t) => r.w + r.A * r.nu * Math.cos(r.nu * t + r.psi);
export const maxSpeed = (r) => Math.abs(r.w) + Math.abs(r.A * r.nu);
export const reverses = (r) => Math.abs(r.A * r.nu) > Math.abs(r.w);
/** signed offset of the notch from the beam */
export const offset = (r, t) => wrap(ringAngle(r, t) - BEAM);
export const isAligned = (r, t, windowDeg) => Math.abs(offset(r, t)) <= windowDeg;
/** shortest time the notch can spend inside the window on one pass (at max speed) */
export const windowTime = (r, windowDeg) => (2 * windowDeg) / maxSpeed(r);

/**
 * Build rings (index 0 = innermost). Speeds vary, directions alternate-ish, some
 * wobble (speed up / slow down) and on Hard+ some reverse direction periodically.
 * Every ring's worst-case window is ≥ P.minWindowMs.
 */
export function generateRings(P, rng) {
  const rings = [];
  let dir = rng.chance(0.5) ? 1 : -1;
  for (let i = 0; i < P.rings; i++) {
    const outer = i / Math.max(1, P.rings - 1); // outer rings a bit slower: they are locked first
    let w = rng.range(P.speed[0], P.speed[1]) * (1 - 0.18 * outer) * dir;
    let A = 0, nu = 0;
    const kind = rng.chance(P.wobble) ? (rng.chance(P.reverse) ? 'reverse' : 'wobble') : 'steady';
    if (kind === 'wobble') { nu = rng.range(1.2, 2.2); A = (Math.abs(w) * rng.range(0.35, 0.7)) / nu; }
    if (kind === 'reverse') { nu = rng.range(0.9, 1.5); A = (Math.abs(w) * rng.range(1.25, 1.6)) / nu; }
    const r = { i, a0: rng.range(0, 360), w, A, nu, psi: rng.range(0, Math.PI * 2), kind };
    // fairness clamp: guarantee the minimum window
    const limit = (2 * P.windowDeg) / (P.minWindowMs / 1000);
    const k = maxSpeed(r) > limit ? limit / maxSpeed(r) : 1;
    r.w *= k; r.A *= k;
    // start well away from the beam so nobody locks by accident on frame 1
    if (Math.abs(offset(r, 0)) < 60) r.a0 += 150;
    rings.push(r);
    dir = rng.chance(0.7) ? -dir : dir;
  }
  return rings;
}

/** Active ring index for a given lock count (outermost first), or -1 when all locked. */
export const activeIndex = (rings, locked) => (locked >= rings.length ? -1 : rings.length - 1 - locked);

/**
 * Resolve a lock attempt at time t.
 * returns { locked, result: 'lock'|'miss'|'done', released: ringIndex|-1, ring }
 */
export function attemptLock(locked, t, rings, P) {
  const ai = activeIndex(rings, locked);
  if (ai < 0) return { locked, result: 'done', released: -1, ring: -1 };
  if (isAligned(rings[ai], t, P.windowDeg)) {
    const n = locked + 1;
    return { locked: n, result: n >= rings.length ? 'done' : 'lock', released: -1, ring: ai };
  }
  if (P.unlockOnMiss && locked > 0) return { locked: locked - 1, result: 'miss', released: ai + 1, ring: ai };
  return { locked, result: 'miss', released: -1, ring: ai };
}

/** Re-phase a released ring so it is flung to the far side of the core. */
export function release(r, t) {
  const cur = ringAngle(r, t);
  return { ...r, a0: r.a0 + (BEAM + 180 - cur) };
}

/** Seconds until the notch next enters the window (scan ahead), or null. */
export function nextWindow(r, t, windowDeg, horizon = 12, step = 1 / 240) {
  for (let s = 0; s <= horizon; s += step) if (isAligned(r, t + s, windowDeg)) return s;
  return null;
}

export function hintFor(rings, locked, t, P) {
  const ai = activeIndex(rings, locked);
  if (ai < 0) return null;
  const r = rings[ai];
  const n = rings.length - locked;
  const dir = r.w > 0 ? 'clockwise' : 'counter-clockwise';
  const turn = (360 / Math.abs(r.w)).toFixed(1);
  const lead = Math.round(Math.abs(r.w) * 0.12);
  let tip;
  if (r.kind === 'reverse') tip = 'It rocks back and forth — wait for the moment it turns around near the beam; it is slowest there.';
  else if (r.kind === 'wobble') tip = 'It surges and slows. Skip the fast passes and press on a slow one.';
  else tip = `Steady spin: press when the gap's leading edge is about ${lead}° before the beam — your reaction lag carries it in.`;
  const nw = nextWindow(r, t, P.windowDeg);
  return `Watch the glowing ring (${n === rings.length ? 'outermost' : `ring ${ai + 1} from the core`}): ${dir}, about ${turn}s per turn. ${tip}${nw !== null ? ` Next pass in ${nw.toFixed(1)}s.` : ''}`;
}
