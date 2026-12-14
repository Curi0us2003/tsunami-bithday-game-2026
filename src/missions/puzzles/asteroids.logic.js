// Asteroid Field (Level 4) — pure, DOM-free generation + validation.
//
// World model (independent of screen size / orientation):
//   x = distance along the track (the camera scrolls +x), y = cross-track 0..100.
//   Everything that moves is a pure function of world time t, so pause = stop t,
//   respawn = rewind t, and the generator can prove reachability with a DP.
//
// Fairness: every pattern segment is validated by `stepReach`, a time-stepped
// reachability DP over cross-track cells using only 70% of Luna's real lateral
// speed and obstacle radii inflated by a safety margin, with Luna pinned to her
// default forward offset. If no path survives, the segment is regenerated.

export const CROSS = 100;
export const PLAYER_R = 3.4;       // hit radius (the sprite is ~5 — hitbox is forgiving)
export const PLAYER_VIS_R = 5.2;
export const PLAYER_VMAX = 72;     // lateral units / s
export const PLAYER_FWD_V = 46;    // forward/back relative to the camera
export const P0 = 34;              // default forward offset from the camera edge
export const OFF_MIN = 12;
export const OFF_MAX = 92;
export const MINE_SPEED = 26;      // homing speed (relative to camera)
export const MINE_DRIFT = 8;       // backwards drift toward the player side
export const MINE_R = 3.2;
export const MINE_LIFE = 6.5;
export const COLLECT_R = 4.6;      // pickup radius added to PLAYER_R
export const V = { dt: 1 / 30, factor: 0.7, inflate: 1.2, pad: 9 };
export const CALM_BEFORE = 1.2;    // s of empty space before a checkpoint gate
export const CALM_AFTER = 1.0;     // s of empty space after it (respawn breathing room)
const NC = CROSS + 1;
const LO = Math.ceil(PLAYER_R);
const HI = Math.floor(CROSS - PLAYER_R);

const BASE = {
  normal: {
    duration: 60, s0: 34, s1: 50, hull: 4, hitDamage: 3, wipeDamage: 8,
    checkpoints: [0.25, 0.5, 0.75],
    pool: { wall: 3, field: 2, sine: 1, shower: 1, ring: 1 },
    gap: [28, 34], wallDt: [1.15, 1.5], wallN: [2, 3], density: 0.6,
    sineA: [24, 32], sineW: [1.2, 1.7], helix: 0, ringW: [0.5, 0.85], ringN: 1,
    showerV: [13, 19], showerMixed: false, cells: 3, dustRatio: 0.6,
  },
  hard: {
    duration: 75, s0: 42, s1: 64, hull: 3, hitDamage: 4, wipeDamage: 12,
    checkpoints: [0.25, 0.5, 0.75],
    pool: { wall: 3, field: 2, sine: 2, shower: 2, ring: 2 },
    gap: [23, 28], wallDt: [0.95, 1.25], wallN: [2, 4], density: 0.85,
    sineA: [28, 38], sineW: [1.5, 2.2], helix: 0.4, ringW: [0.8, 1.3], ringN: 2,
    showerV: [16, 25], showerMixed: true, cells: 2, dustRatio: 0.7,
  },
  insane: {
    duration: 90, s0: 50, s1: 78, hull: 3, hitDamage: 5, wipeDamage: 15,
    checkpoints: [0.33, 0.66],
    pool: { wall: 3, field: 2, sine: 2, shower: 2, ring: 2, mines: 2 },
    gap: [19, 24], wallDt: [0.82, 1.1], wallN: [3, 4], density: 1.0,
    sineA: [32, 42], sineW: [1.8, 2.6], helix: 0.6, ringW: [1.1, 1.7], ringN: 2,
    showerV: [20, 30], showerMixed: true, cells: 1, dustRatio: 0.75,
  },
};

/** Tuning for a difficulty + variant. 'final' = ~35 s very dense "core tunnel" sprint. */
export function getParams(difficulty = 'hard', variant = 'standard') {
  const b = BASE[difficulty] || BASE.hard;
  const d = BASE[difficulty] ? difficulty : 'hard';
  if (variant !== 'final') return { ...b, difficulty: d, variant: 'standard', theme: 'field' };
  return {
    ...b, difficulty: d, variant: 'final', theme: 'core',
    duration: 35, s0: b.s0 * 1.25, s1: b.s1 * 1.2,
    density: b.density + 0.3, gap: [b.gap[0] - 1, b.gap[1] - 2], wallDt: b.wallDt.map((v) => v * 0.9),
    wallN: [3, 4], checkpoints: d === 'insane' ? [] : [0.5],
    pool: { wall: 3, sine: 2, ring: 2, shower: 2, field: 1, ...(d === 'insane' ? { mines: 1 } : {}) },
    helix: Math.max(0.5, b.helix), ringN: 2, showerMixed: true, cells: 1,
  };
}

export const PARAMS = {
  normal: getParams('normal'), hard: getParams('hard'), insane: getParams('insane'),
  final: { normal: getParams('normal', 'final'), hard: getParams('hard', 'final'), insane: getParams('insane', 'final') },
};

/** Camera kinematics: speed ramps linearly s0 → s1 over `duration`. */
export function makeKin(P) {
  const T = P.duration, s0 = P.s0, s1 = P.s1, a = (s1 - s0) / (2 * T);
  const D = s0 * T + a * T * T;
  return {
    T, D, s0, s1,
    speed: (t) => (t <= 0 ? s0 : t >= T ? s1 : s0 + (s1 - s0) * (t / T)),
    X: (t) => (t <= 0 ? s0 * t : t <= T ? s0 * t + a * t * t : D + s1 * (t - T)),
    tOf: (x) => (x <= 0 ? x / s0 : x <= D ? (a > 1e-9 ? (-s0 + Math.sqrt(s0 * s0 + 4 * a * x)) / (2 * a) : x / s0) : T + (x - D) / s1),
  };
}

/** Position of an obstacle at world time t (writes into out). */
export function obstaclePos(o, t, out) {
  const dt = t - o.tRef;
  if (o.m === 1) { out.x = o.x; out.y = o.c + o.A * Math.sin(o.w * dt + o.ph); }
  else if (o.m === 2) { const a = o.a0 + o.w * dt; out.x = o.cx + o.R * Math.cos(a); out.y = o.cy + o.R * Math.sin(a); }
  else { out.x = o.x; out.y = o.y + (o.vy || 0) * dt; }
  return out;
}

export const circleHit = (ax, ay, ar, bx, by, br) => {
  const dx = ax - bx, dy = ay - by, r = ar + br;
  return dx * dx + dy * dy < r * r;
};

/** lateral reach (units) the validator grants in `dt` seconds */
export const fairReach = (dt) => PLAYER_VMAX * V.factor * dt;

/**
 * Reachability DP over cross-track cells from tA to tB.
 * reach: Uint8Array(101) of cells Luna can be in at tA. Returns the set at tB or null.
 * If `record` is an array, pushes { t, cells } per step (used to trace a path).
 */
export function stepReach(obs, kin, tA, tB, reach, record) {
  const dt = V.dt;
  const k = Math.max(1, Math.floor(fairReach(dt)));
  let cur = reach.slice();
  let nxt = new Uint8Array(NC);
  const free = new Uint8Array(NC);
  const p = { x: 0, y: 0 };
  const steps = Math.max(1, Math.ceil((tB - tA) / dt));
  for (let s = 1; s <= steps; s++) {
    const t = tA + (s * (tB - tA)) / steps;
    const px = kin.X(t) + P0;
    free.fill(0);
    for (let i = LO; i <= HI; i++) free[i] = 1;
    for (let n = 0; n < obs.length; n++) {
      const o = obs[n];
      obstaclePos(o, t, p);
      const rr = o.r + PLAYER_R + V.inflate;
      const dx = Math.abs(p.x - px);
      if (dx >= rr) continue;
      const h = Math.sqrt(rr * rr - dx * dx);
      const a = Math.max(LO, Math.ceil(p.y - h)), b = Math.min(HI, Math.floor(p.y + h));
      for (let i = a; i <= b; i++) free[i] = 0;
    }
    let any = 0;
    for (let i = LO; i <= HI; i++) {
      let v = 0;
      if (free[i]) for (let j = i - k; j <= i + k; j++) if (j >= LO && j <= HI && cur[j]) { v = 1; break; }
      nxt[i] = v; any |= v;
    }
    if (!any) return null;
    const tmp = cur; cur = nxt; nxt = tmp;
    if (record) record.push({ t, cells: cur.slice() });
  }
  return cur;
}

const centerReach = () => { const r = new Uint8Array(NC); r[49] = r[50] = r[51] = 1; return r; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

function pickWeighted(rng, pool, avoid) {
  const entries = Object.entries(pool).filter(([k]) => k !== avoid);
  const list = entries.length ? entries : Object.entries(pool);
  let total = 0; for (const [, w] of list) total += w;
  let r = rng.next() * total;
  for (const [k, w] of list) { r -= w; if (r <= 0) return k; }
  return list[list.length - 1][0];
}

function rock(rng, o) {
  return { shape: rng.int(0, 11), rot0: rng.range(0, Math.PI * 2), spin: rng.range(-1.6, 1.6), vr: o.r / 0.86, ...o };
}

function randomReachable(rng, reach) {
  const cells = [];
  for (let i = LO; i <= HI; i++) if (reach[i]) cells.push(i);
  return cells.length ? rng.pick(cells) : 50;
}

/** Build one pattern segment starting at world x0. Obstacles stay inside [x0+pad, x1-pad]. */
export function buildPattern(kind, x0, P, kin, rng, reach, easy = false) {
  const pad = V.pad;
  const spAt = (x) => kin.speed(kin.tOf(x - P0));
  const tRefOf = (x) => kin.tOf(x - P0);
  const obs = [];
  const info = { kind };
  let x1 = x0;

  if (kind === 'wall') {
    const n = easy ? 2 : rng.int(P.wallN[0], P.wallN[1]);
    let x = x0 + pad + 7;
    const gapR = easy ? [38, 44] : P.gap;
    let w = rng.range(gapR[0], gapR[1]);
    let g = clamp(randomReachable(rng, reach) + rng.range(-22, 22), w / 2 + 3, CROSS - w / 2 - 3);
    info.gaps = [];
    for (let i = 0; i < n; i++) {
      if (i > 0) {
        const dt = rng.range(P.wallDt[0], P.wallDt[1]);
        x += spAt(x) * dt;
        const reachU = fairReach(dt) * 0.8;
        w = rng.range(gapR[0], gapR[1]);
        g = clamp(g + rng.range(-reachU, reachU), w / 2 + 3, CROSS - w / 2 - 3);
      }
      info.gaps.push({ x, g, w });
      // fill above the gap
      let edge = g - w / 2;
      while (edge > -6) {
        const r = rng.range(3.4, 6.8);
        const cy = edge - r;
        obs.push(rock(rng, { m: 0, x: x + rng.range(-1.6, 1.6), y: cy, r, tRef: tRefOf(x) }));
        edge = cy - r * 0.55;
      }
      edge = g + w / 2;
      while (edge < CROSS + 6) {
        const r = rng.range(3.4, 6.8);
        const cy = edge + r;
        obs.push(rock(rng, { m: 0, x: x + rng.range(-1.6, 1.6), y: cy, r, tRef: tRefOf(x) }));
        edge = cy + r * 0.55;
      }
    }
    x1 = x + 7 + pad + 2;
  } else if (kind === 'sine') {
    const helix = rng.chance(P.helix);
    const n = rng.int(7, 11);
    const sp = rng.range(13, 16.5);
    const A = rng.range(P.sineA[0], P.sineA[1]) * (helix ? 0.85 : 1);
    const w = rng.range(P.sineW[0], P.sineW[1]) * (rng.chance(0.5) ? 1 : -1);
    const dph = rng.range(0.5, 0.85);
    const ph0 = rng.range(0, Math.PI * 2);
    let x = x0 + pad + 5;
    for (let i = 0; i < n; i++, x += sp) {
      const r = rng.range(3.0, 4.2);
      obs.push(rock(rng, { m: 1, x, c: 50, A, w, ph: ph0 + i * dph, r, tRef: 0 }));
      if (helix) obs.push(rock(rng, { m: 1, x, c: 50, A, w, ph: ph0 + i * dph + Math.PI, r: r * 0.92, tRef: 0 }));
    }
    info.helix = helix; info.A = A;
    x1 = x - sp + 5 + pad + 2;
  } else if (kind === 'ring') {
    const nRings = easy ? 1 : rng.int(1, P.ringN);
    let x = x0 + pad;
    info.rings = [];
    for (let k = 0; k < nRings; k++) {
      const R = rng.range(14, 21);
      const r = rng.range(3.2, 4.2);
      const cx = x + R + r + 1;
      const cy = rng.range(R + r - 6, CROSS - R - r + 6);
      const slots = Math.max(8, Math.round((Math.PI * 2 * R) / (2 * r * 1.08)));
      const slotArc = (Math.PI * 2) / slots;
      const needArc = (2 * (PLAYER_R + V.inflate + r) + 3) / R;
      const gapSlots = Math.min(slots - 4, Math.ceil(needArc / slotArc) + (easy ? 2 : 1));
      const w = rng.range(P.ringW[0], P.ringW[1]) * (rng.chance(0.5) ? 1 : -1);
      const a0 = rng.range(0, Math.PI * 2);
      for (let s = gapSlots; s < slots; s++) {
        obs.push(rock(rng, { m: 2, cx, cy, R, a0: a0 + s * slotArc, w, r, tRef: tRefOf(cx) }));
      }
      info.rings.push({ cx, cy, R, dir: w > 0 ? 'clockwise' : 'counter-clockwise' });
      x = cx + R + r + rng.range(8, 16);
    }
    x1 = x + pad - 4;
  } else if (kind === 'shower') {
    const dur = rng.range(2.2, 3.1);
    const L = spAt(x0) * dur;
    const count = Math.round(L / 11 * P.density);
    const dir = rng.chance(0.5) ? 1 : -1;
    info.dir = dir > 0 ? 'downward' : 'upward';
    info.mixed = P.showerMixed;
    const xs = [];
    for (let i = 0; i < count; i++) xs.push(x0 + pad + 4 + rng.next() * (L - 8));
    xs.sort((a, b) => a - b);
    for (const x of xs) {
      const d = P.showerMixed && rng.chance(0.4) ? -dir : dir;
      const r = rng.range(2.6, 5.2);
      obs.push(rock(rng, { m: 0, x, y: rng.range(4, 96), vy: d * rng.range(P.showerV[0], P.showerV[1]), r, tRef: tRefOf(x), streak: true }));
    }
    x1 = x0 + L + pad;
  } else { // field / mines
    const mines = kind === 'mines';
    const dur = rng.range(2.3, 3.2);
    const L = spAt(x0) * dur;
    const want = Math.round((L * CROSS) / 900 * (mines ? 0.45 : P.density) * (easy ? 0.5 : 1));
    const placed = [];
    for (let tries = 0; placed.length < want && tries < want * 25; tries++) {
      const r = rng.chance(0.25) ? rng.range(6, 8.5) : rng.range(2.4, 5);
      const x = x0 + pad + r + rng.next() * (L - 2 * r);
      const y = rng.range(-2, CROSS + 2);
      if (placed.some((q) => Math.hypot(q.x - x, q.y - y) < q.r + r + 2 * PLAYER_R + 4)) continue;
      placed.push({ x, y, r });
      obs.push(rock(rng, { m: 0, x, y, vy: rng.range(-6, 6), r, tRef: tRefOf(x) }));
    }
    x1 = x0 + L + pad;
    if (mines) {
      info.mines = [];
      const m = rng.int(2, 3);
      for (let i = 0; i < m; i++) info.mines.push({ x: x0 + (L * (i + 0.5)) / m, y: rng.range(15, 85) });
    }
  }
  return { kind, x0, x1, obs, info };
}

/**
 * Generate a full validated run.
 * Returns { P, kin, segs, dust, checkpoints, goalX, dustNeeded }.
 */
export function generateRun(P, rng) {
  const kin = makeKin(P);
  const goalX = kin.D + P0;
  const segs = [];
  const records = [];
  let reach = new Uint8Array(NC); reach[50] = 1;
  // intro runway
  let x = P0 + kin.s0 * 2.6;
  reach = stepReach([], kin, 0, kin.tOf(x - P0), reach, records);
  segs.push({ kind: 'calm', x0: -100, x1: x, obs: [], info: { kind: 'calm' } });
  const cps = P.checkpoints.map((f) => f * kin.D).filter((cx) => cx > x + 60);
  const checkpoints = [];
  let cpi = 0;
  let last = null;
  while (x < goalX - 40) {
    let limit = goalX - 20;
    if (cpi < cps.length) {
      const cpX = cps[cpi];
      const sp = kin.speed(kin.tOf(cpX - P0));
      const calmStart = cpX - sp * CALM_BEFORE;
      if (x + sp * 1.5 > calmStart) {
        const calmEnd = cpX + sp * CALM_AFTER;
        const tc = kin.tOf(cpX - P0);
        reach = stepReach([], kin, kin.tOf(x - P0), tc, reach, records);
        // the calm stretch lets every lane reach the centre before the gate → converge
        reach = centerReach();
        records.push({ t: tc, cells: reach.slice(), reset: true });
        reach = stepReach([], kin, tc, kin.tOf(calmEnd - P0), reach, records);
        segs.push({ kind: 'calm', x0: x, x1: calmEnd, obs: [], info: { kind: 'calm' }, checkpoint: cpi });
        checkpoints.push({ x: cpX, t: tc, y: 50 });
        x = calmEnd; cpi++;
        continue;
      }
      limit = calmStart;
    }
    let kind = pickWeighted(rng, P.pool, last);
    let seg = null, res = null, rec = null;
    for (let tries = 0; tries < 12 && !res; tries++) {
      if (tries === 4 || tries === 7) kind = pickWeighted(rng, P.pool, kind);
      seg = buildPattern(tries < 10 ? kind : 'wall', x, P, kin, rng, reach, tries >= 10);
      if (seg.x1 > limit) continue;
      rec = [];
      res = stepReach(seg.obs, kin, kin.tOf(seg.x0 - P0), kin.tOf(seg.x1 - P0), reach, rec);
    }
    if (!res) {
      // safety net: a short empty stretch (always passable)
      const x1 = Math.min(limit, x + kin.speed(kin.tOf(x - P0)) * 1.2);
      rec = [];
      res = stepReach([], kin, kin.tOf(x - P0), kin.tOf(x1 - P0), reach, rec);
      seg = { kind: 'calm', x0: x, x1, obs: [], info: { kind: 'calm' } };
    }
    for (const r of rec) records.push(r);
    reach = res;
    segs.push(seg);
    if (seg.kind !== 'calm') last = seg.kind;
    x = seg.x1;
  }
  const endRec = [];
  reach = stepReach([], kin, kin.tOf(x - P0), kin.tOf(goalX + 30 - P0), reach, endRec);
  for (const r of endRec) records.push(r);
  segs.push({ kind: 'calm', x0: x, x1: goalX + 400, obs: [], info: { kind: 'calm' } });

  // trace one surviving path backwards and lay stardust along it
  const k = Math.max(1, Math.floor(fairReach(V.dt)));
  const path = new Array(records.length);
  let y = 50, best = 1e9;
  const lastCells = records[records.length - 1].cells;
  for (let i = LO; i <= HI; i++) if (lastCells[i] && Math.abs(i - 50) < best) { best = Math.abs(i - 50); y = i; }
  path[records.length - 1] = y;
  for (let i = records.length - 1; i > 0; i--) {
    const prev = records[i - 1].cells;
    let pick = -1, bd = 1e9;
    const lo = records[i].reset ? LO : y - k, hi = records[i].reset ? HI : y + k;
    for (let j = Math.max(LO, lo); j <= Math.min(HI, hi); j++) if (prev[j] && Math.abs(j - y) < bd) { bd = Math.abs(j - y); pick = j; }
    if (pick < 0) pick = y; // cannot happen if the DP is consistent
    y = pick; path[i - 1] = y;
  }
  const resetTimes = records.filter((r) => r.reset).map((r) => r.t);
  const dust = [];
  let nextT = 3.0;
  for (let i = 0; i < records.length; i++) {
    const t = records[i].t;
    if (t < nextT) continue;
    if (t > kin.T - 0.5) break;
    if (resetTimes.some((rt) => t > rt - CALM_BEFORE - 0.2 && t < rt + 0.2)) continue;
    dust.push({ x: kin.X(t) + P0, y: path[i], t, cell: false });
    nextT = t + 0.62;
  }
  // a few energy cells replace stardust in the middle of the run
  const mid = dust.filter((d) => d.t > kin.T * 0.15 && d.t < kin.T * 0.9);
  for (const d of rng.shuffle(mid).slice(0, P.cells)) d.cell = true;
  const dustTotal = dust.filter((d) => !d.cell).length;
  return {
    P, kin, segs, dust, checkpoints, goalX,
    dustTotal, dustNeeded: Math.max(1, Math.round(dustTotal * P.dustRatio)),
  };
}

/**
 * Independent re-check: from the start (or a checkpoint respawn at y=50), a path
 * survives to the goal under the conservative fairness model.
 */
export function validateRun(run, fromCheckpoint = -1) {
  const { kin, segs, checkpoints } = run;
  let reach = centerReach();
  let t = fromCheckpoint >= 0 ? checkpoints[fromCheckpoint].t : 0;
  if (fromCheckpoint < 0) { reach = new Uint8Array(NC); reach[50] = 1; }
  for (const s of segs) {
    const tA = Math.max(t, kin.tOf(s.x0 - P0));
    const tB = kin.tOf(Math.min(s.x1, run.goalX + 30) - P0);
    if (tB <= t) continue;
    if (s.checkpoint !== undefined && s.checkpoint !== fromCheckpoint) {
      const cp = checkpoints[s.checkpoint];
      reach = stepReach(s.obs, kin, tA, cp.t, reach);
      if (!reach) return false;
      reach = centerReach();
      reach = stepReach(s.obs, kin, cp.t, tB, reach);
    } else {
      reach = stepReach(s.obs, kin, tA, tB, reach);
    }
    if (!reach) return false;
    t = tB;
    if (s.x1 >= run.goalX + 30) break;
  }
  return true;
}

/** The pattern segment Luna will meet next (for hints / warnings). */
export function nextSegment(run, playerX) {
  for (const s of run.segs) if (s.kind !== 'calm' && s.x1 > playerX + 4) return s;
  return null;
}

const where = (y) => (y < 34 ? 'the top' : y > 66 ? 'the bottom' : 'the middle');

/** Bolt's advice for a segment (lateral words assume the side-scrolling layout; portrait swaps them). */
export function describeSegment(seg, portrait = false) {
  if (!seg) return 'Clear space ahead — just hold steady and follow the stardust to the beacon.';
  const W = (s) => (portrait ? s.replace('the top', 'the left').replace('the bottom', 'the right').replace('the middle', 'the centre') : s);
  const i = seg.info;
  switch (seg.kind) {
    case 'wall':
      return W(`Rock walls (${i.gaps.length}). Gaps go ${i.gaps.map((g) => where(g.g)).join(' → ')}. Line up with the first gap early, then slide toward the next while you are between walls.`);
    case 'sine':
      return `A ${i.helix ? 'double-helix' : 'snaking'} asteroid stream. Don't fight it: hover near one edge, watch the wave swing away, then cut across in its wake.`;
    case 'ring': {
      const r = i.rings[0];
      return W(`Spinning debris ring (${r.dir}) centred near ${where(r.cy)}. Either skirt the wider side or wait for the opening to swing toward you and dart through the hub.`);
    }
    case 'shower':
      return `Crossing meteor shower${i.mixed ? ' from both sides' : ` falling ${i.dir}`}. Ease off the throttle (back off) to buy time, and slip behind each streak right after it passes.`;
    case 'mines':
      return 'Homing mines ahead. They are slower than you: keep moving in wide arcs, lure them into a corner, then cut back. They fizzle after a few seconds.';
    default:
      return W('Drifting boulders. The big ones drift slowly — aim for the widest dark lane and make small corrections, not big swerves.');
  }
}
