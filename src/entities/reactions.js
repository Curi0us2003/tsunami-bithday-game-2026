// Little click reactions between Luna and Bolt — kisses, fainting, hugs, dances, sneezes…
// Used on the title page and on both ships. Poses are in sprite units (× the caller's scale);
// `dir` = +1 when Bolt stands to the right of Luna, `gap` = distance between them in units.
const TAU = Math.PI * 2;
const clamp = (k) => Math.max(0, Math.min(1, k));
const ease = (k) => 1 - (1 - clamp(k)) ** 3;
const seg = (u, a, b) => clamp((u - a) / (b - a));
const bump = (u, a, b) => Math.sin(Math.PI * seg(u, a, b));      // 0 → 1 → 0 between a and b
const there = (u, a, b, c, d) => ease(seg(u, a, b)) - ease(seg(u, c, d)); // go at a-b, come back at c-d

export const REACTIONS = {
  kiss: { // Luna kisses Bolt… he faints from happiness
    dur: 3.8,
    lines: [[0.5, 'luna', 'Mwah! 💋'], [1.35, 'bolt', '*faints from pure happiness*']],
    fx: [[0.55, 'hearts', 'bolt'], [1.5, 'stars', 'bolt'], [2.3, 'stars', 'bolt']],
    pose: (u, gap, dir) => {
      const go = there(u, 0, 0.5, 0.9, 1.4), fall = there(u, 1.2, 1.5, 3.1, 3.6);
      return { luna: { dx: dir * Math.max(0, gap - 26) * go, dy: -8 * go, mood: 'love', tilt: go * 0.6 * dir }, bolt: { rot: dir * 1.45 * fall, mood: u > 1.2 && u < 3.3 ? 'dizzy' : u > 0.5 ? 'blush' : 'surprised' } };
    },
  },
  boltKiss: { // Bolt rolls over for a kiss on the cheek; Luna swoons
    dur: 3.4,
    lines: [[0.7, 'bolt', 'Smooch!'], [1.3, 'luna', 'Hehe… Bolt! 🙈']],
    fx: [[0.75, 'hearts', 'luna'], [1.1, 'hearts', 'luna']],
    pose: (u, gap, dir) => {
      const go = there(u, 0, 0.65, 1.1, 1.7);
      return { bolt: { dx: -dir * Math.max(0, gap - 30) * go, mood: u > 0.6 ? 'love' : 'happy' }, luna: { dy: -14 * bump(u, 0.8, 2.6), tilt: Math.sin(u * 7) * 0.5 * seg(u, 0.8, 2.6), mood: u > 0.75 ? 'blush' : 'surprised' } };
    },
  },
  faint: { // Bolt sees how cute she is and faints dramatically
    dur: 3.2,
    lines: [[0.1, 'bolt', 'Too… cute… *faints*'], [1.4, 'luna', 'Bolt?! Are you okay?']],
    fx: [[0.9, 'stars', 'bolt'], [1.8, 'stars', 'bolt']],
    pose: (u, gap, dir) => {
      const wob = u < 0.6 ? Math.sin(u * 30) * 0.1 : 0, fall = there(u, 0.55, 0.85, 2.6, 3.1);
      return { bolt: { rot: wob + dir * 1.5 * fall, mood: u < 0.55 ? 'love' : u < 2.8 ? 'dizzy' : 'happy' }, luna: { mood: u > 0.8 && u < 2.6 ? 'surprised' : 'happy', dx: dir * 10 * bump(u, 1, 2.4) } };
    },
  },
  lunaFaint: { // Luna swoons — Bolt catches her
    dur: 3.4,
    lines: [[0.15, 'luna', '*swoons*'], [0.9, 'bolt', 'Gotcha! I\'ll always catch you.']],
    fx: [[1.0, 'hearts', 'luna']],
    pose: (u, gap, dir) => {
      const fall = there(u, 0.2, 0.7, 2.5, 3.1), catchK = there(u, 0.3, 0.8, 2.6, 3.2);
      return { luna: { rot: -dir * 1.2 * fall, dy: 8 * fall, mood: u > 0.25 && u < 2.7 ? 'dizzy' : 'love' }, bolt: { dx: -dir * Math.max(0, gap - 30) * catchK, mood: u > 0.8 ? 'love' : 'surprised' } };
    },
  },
  hug: {
    dur: 3.0,
    lines: [[0.6, 'bolt', 'Hug! ❤'], [1.4, 'luna', 'Best hugs in the galaxy.']],
    fx: [[0.65, 'hearts', 'mid'], [1.3, 'hearts', 'mid']],
    pose: (u, gap, dir) => {
      const go = there(u, 0, 0.55, 2.3, 2.9), half = Math.max(0, gap - 30) / 2;
      const sq = 1 - 0.06 * bump(u, 0.6, 1.4);
      return { luna: { dx: dir * half * go, mood: 'love', sy: sq }, bolt: { dx: -dir * half * go, mood: 'love', sy: sq } };
    },
  },
  dance: {
    dur: 3.4,
    lines: [[0.1, 'bolt', 'Dance break! 🎶'], [1.6, 'luna', 'Look at those moves!']],
    fx: [[0.3, 'notes', 'mid'], [1.2, 'notes', 'mid'], [2.1, 'notes', 'mid']],
    pose: (u) => {
      const k = seg(u, 0, 0.3) * (1 - seg(u, 3, 3.4));
      return { luna: { dy: -Math.abs(Math.sin(u * 9)) * 10 * k, tilt: Math.sin(u * 9) * 0.7 * k, mood: 'happy' }, bolt: { dy: -Math.abs(Math.sin(u * 9 + 1.5)) * 8 * k, rot: Math.sin(u * 9 + 1.5) * 0.18 * k, mood: 'happy' } };
    },
  },
  sneeze: {
    dur: 2.6,
    lines: [[0.85, 'bolt', 'AAA-CHOO!'], [1.6, 'bolt', '…excuse me. Space dust.']],
    fx: [[0.85, 'puff', 'bolt']],
    pose: (u, gap, dir) => {
      const wind = seg(u, 0, 0.8), snap = bump(u, 0.8, 1.2);
      return { bolt: { rot: -dir * 0.25 * wind * (u < 0.8 ? 1 : 0) + dir * 0.35 * snap, mood: u < 0.8 ? 'surprised' : u < 1.4 ? 'worried' : 'happy' }, luna: { dx: -dir * 12 * bump(u, 0.85, 1.8), mood: u > 0.85 && u < 1.8 ? 'surprised' : 'happy' } };
    },
  },
  flip: { // Luna does a little loop in the air
    dur: 1.8,
    lines: [[0.1, 'luna', 'Wheee!']],
    fx: [[1.0, 'sparks', 'luna']],
    pose: (u) => ({ luna: { rot: TAU * ease(seg(u, 0.1, 1.0)), dy: -26 * bump(u, 0, 1.1), mood: 'happy' }, bolt: { mood: u > 0.9 ? 'happy' : 'surprised' } }),
  },
  jump: { // Bolt jumps for joy
    dur: 1.6,
    lines: [[0.05, 'bolt', 'Boing!']],
    fx: [[1.0, 'sparks', 'bolt']],
    pose: (u) => {
      const air = bump(u, 0.15, 0.95), land = bump(u, 0.95, 1.25), pre = bump(u, 0, 0.15);
      return { bolt: { dy: -34 * air, sy: 1 - 0.18 * (land + pre) + 0.08 * air, mood: 'happy' } };
    },
  },
  giggle: {
    dur: 2.0,
    lines: [[0.1, 'luna', 'Hehe, that tickles!']],
    fx: [[0.4, 'sparks', 'luna']],
    pose: (u) => ({ luna: { dx: Math.sin(u * 40) * 2.5 * (1 - seg(u, 1.4, 2)), tilt: Math.sin(u * 20) * 0.3, mood: 'happy' }, bolt: { mood: 'happy' } }),
  },
  boop: {
    dur: 2.4,
    lines: [[0.55, 'bolt', 'Boop! 👉'], [1.1, 'luna', '…did you just boop me?']],
    fx: [[0.55, 'sparks', 'luna']],
    pose: (u, gap, dir) => {
      const go = there(u, 0, 0.5, 0.7, 1.1);
      return { bolt: { dx: -dir * Math.max(0, gap - 34) * go, rot: -dir * 0.2 * go, mood: 'happy' }, luna: { dy: -6 * bump(u, 0.5, 0.8), mood: u > 0.55 ? 'blush' : 'normal' } };
    },
  },
  highfive: {
    dur: 2.0,
    lines: [[0.45, 'bolt', 'High five!']],
    fx: [[0.45, 'sparks', 'mid']],
    pose: (u, gap, dir) => {
      const lean = bump(u, 0, 0.9);
      return { luna: { dx: dir * 10 * lean, dy: -8 * lean, mood: 'happy' }, bolt: { dx: -dir * 10 * lean, rot: -dir * 0.15 * lean, mood: 'happy' } };
    },
  },
  sleepy: {
    dur: 3.2,
    lines: [[0.2, 'luna', '*yawns*'], [0.9, 'bolt', 'Zzz… five more minutes…']],
    fx: [[1.0, 'zzz', 'bolt'], [1.8, 'zzz', 'luna'], [2.4, 'zzz', 'bolt']],
    pose: (u, gap, dir) => {
      const lean = there(u, 0.4, 0.9, 2.6, 3.1);
      return { luna: { dy: 6 * lean, rot: dir * 0.25 * lean, mood: u > 0.4 && u < 2.8 ? 'sleep' : 'normal' }, bolt: { rot: -dir * 0.18 * lean, mood: u > 0.5 && u < 2.8 ? 'sleep' : 'normal' } };
    },
  },
  heart: {
    dur: 3.0,
    lines: [[0.3, 'luna', 'Love you, Bolt.'], [1.3, 'bolt', 'Love you more! (I checked. It\'s more.)']],
    fx: [[0.4, 'bigheart', 'mid'], [1.2, 'hearts', 'mid']],
    pose: (u, gap, dir) => {
      const lean = there(u, 0, 0.4, 2.4, 3);
      return { luna: { dx: dir * 6 * lean, tilt: dir * 0.4 * lean, mood: 'love' }, bolt: { dx: -dir * 6 * lean, mood: 'love' } };
    },
  },
};

// what happens when you click each of them (kisses and faints come up most)
export const ON_BOLT = ['faint', 'boltKiss', 'faint', 'sneeze', 'jump', 'boop', 'highfive', 'dance', 'boltKiss', 'sleepy'];
export const ON_LUNA = ['kiss', 'flip', 'giggle', 'kiss', 'lunaFaint', 'hug', 'heart', 'dance', 'hug'];

/** Plays one reaction at a time. say(who, text) shows a line; fx(kind, who) spawns particles. */
export class Reactor {
  constructor({ say, fx } = {}) { this.say = say; this.fx = fx; this.cur = null; this.last = null; }
  get active() { return !!this.cur; }
  pick(who) {
    const list = (who === 'luna' ? ON_LUNA : ON_BOLT).filter((k) => k !== this.last);
    return list[Math.floor(Math.random() * list.length)];
  }
  start(kind) {
    if (!REACTIONS[kind]) return;
    this.cur = { kind, def: REACTIONS[kind], u: 0, li: 0, fi: 0 };
    this.last = kind;
  }
  click(who) { if (!this.cur || this.cur.u > 0.8) this.start(this.pick(who)); return this.last; }
  update(dt) {
    const r = this.cur; if (!r) return;
    r.u += dt;
    const { lines = [], fx = [] } = r.def;
    while (r.li < lines.length && r.u >= lines[r.li][0]) { const [, who, text] = lines[r.li++]; this.say?.(who, text); }
    while (r.fi < fx.length && r.u >= fx[r.fi][0]) { const [, kind, who] = fx[r.fi++]; this.fx?.(kind, who); }
    if (r.u >= r.def.dur) this.cur = null;
  }
  /** current pose overrides: { luna: {...}, bolt: {...} } (empty when idle) */
  pose(gap = 70, dir = 1) {
    if (!this.cur) return { luna: {}, bolt: {} };
    const p = this.cur.def.pose(this.cur.u, gap, dir || 1);
    return { luna: p.luna || {}, bolt: p.bolt || {} };
  }
}

/** draw a sprite with a pose: offset, rotation around its feet, squash */
export function posed(c, x, y, s, pose, pivotY, draw) {
  c.save();
  c.translate(x + (pose.dx || 0) * s, y + (pose.dy || 0) * s + pivotY * s);
  if (pose.rot) c.rotate(pose.rot);
  if (pose.sy && pose.sy !== 1) c.scale(1 / Math.sqrt(pose.sy), pose.sy);
  c.translate(0, -pivotY * s);
  draw();
  c.restore();
}

/** little stars circling a dizzy head */
export function dizzyStars(c, x, y, s, t) {
  for (let i = 0; i < 3; i++) {
    const a = t * 5 + (i / 3) * TAU;
    const px = x + Math.cos(a) * 14 * s, py = y + Math.sin(a) * 4 * s;
    c.fillStyle = '#ffd24a';
    c.beginPath();
    for (let k = 0; k < 10; k++) { const r = (k % 2 ? 1.2 : 3) * s, b = (k / 10) * TAU; c.lineTo(px + Math.cos(b) * r, py + Math.sin(b) * r); }
    c.fill();
  }
}

export const LUNA_PIVOT = 14, BOLT_PIVOT = 22;
