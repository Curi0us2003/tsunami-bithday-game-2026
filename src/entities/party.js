// Birthday party effects in screen space: fireworks and confetti.
const TAU = Math.PI * 2;
const COLORS = ['255,111,181', '255,210,74', '54,226,255', '192,132,255', '70,240,160', '255,154,46', '255,255,255'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];

export class Fireworks {
  constructor() { this.rockets = []; this.sparks = []; this.wait = 0.3; }
  /** rate = rockets per second; area = {x, y, w, h} where they burst */
  update(dt, area, rate = 0.8, onPop) {
    this.wait -= dt;
    if (rate > 0 && this.wait <= 0) {
      this.wait = (0.4 + Math.random()) / rate;
      const tx = area.x + area.w * (0.12 + Math.random() * 0.76), ty = area.y + area.h * (0.1 + Math.random() * 0.45);
      this.rockets.push({ x: tx + (Math.random() - 0.5) * 60, y: area.y + area.h, tx, ty, rgb: pick(COLORS), t: 0 });
    }
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const r = this.rockets[i];
      r.t += dt;
      const k = Math.min(1, r.t / 0.9);
      r.cx = r.x + (r.tx - r.x) * k; r.cy = r.y + (r.ty - r.y) * (1 - (1 - k) ** 2);
      if (k >= 1) { this.burst(r.tx, r.ty, r.rgb); this.rockets.splice(i, 1); onPop?.(); }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 70 * dt; s.vx *= 0.985; s.vy *= 0.985;
      if (s.life > s.max) this.sparks.splice(i, 1);
    }
  }
  burst(x, y, rgb = pick(COLORS), n = 70, heart = Math.random() < 0.3) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      let vx, vy;
      if (heart) { // a heart-shaped burst
        const hx = 16 * Math.sin(a) ** 3, hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a));
        vx = hx * 9; vy = hy * 9;
      } else { const v = 120 + Math.random() * 120; vx = Math.cos(a) * v; vy = Math.sin(a) * v; }
      if (this.sparks.length < 1400) this.sparks.push({ x, y, vx, vy, life: 0, max: 1.1 + Math.random() * 0.7, rgb: Math.random() < 0.15 ? '255,255,255' : rgb });
    }
  }
  draw(c) {
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const r of this.rockets) { c.fillStyle = `rgba(${r.rgb},.9)`; c.fillRect(r.cx - 1.5, r.cy - 1.5, 3, 3); c.fillStyle = 'rgba(255,220,180,.35)'; c.fillRect(r.cx - 1, r.cy, 2, 10); }
    for (const s of this.sparks) {
      const a = 1 - s.life / s.max;
      c.fillStyle = `rgba(${s.rgb},${a})`; c.fillRect(s.x - 1.4, s.y - 1.4, 2.8, 2.8);
      if (a > 0.6) { c.fillStyle = `rgba(${s.rgb},${(a - 0.6) * 0.5})`; c.beginPath(); c.arc(s.x, s.y, 5, 0, TAU); c.fill(); }
    }
    c.restore();
  }
}

export class Confetti {
  constructor() { this.bits = []; }
  update(dt, W, H, rate = 30) {
    this.acc = (this.acc || 0) + rate * dt;
    for (; this.acc >= 1; this.acc--) {
      if (this.bits.length > 500) continue;
      this.bits.push({ x: Math.random() * W, y: -10, vx: (Math.random() - 0.5) * 40, vy: 40 + Math.random() * 70, r: Math.random() * TAU, vr: (Math.random() - 0.5) * 8, w: 4 + Math.random() * 5, h: 2 + Math.random() * 4, rgb: pick(COLORS) });
    }
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i];
      b.x += (b.vx + Math.sin(b.y * 0.03) * 20) * dt; b.y += b.vy * dt; b.r += b.vr * dt;
      if (b.y > H + 20) this.bits.splice(i, 1);
    }
  }
  /** a big burst from a point (e.g. when the candles go out) */
  pop(x, y, n = 160) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = 150 + Math.random() * 350; this.bits.push({ x, y, vx: Math.cos(a) * v * 0.6, vy: Math.sin(a) * v - 120, r: Math.random() * TAU, vr: (Math.random() - 0.5) * 10, w: 4 + Math.random() * 5, h: 2 + Math.random() * 4, rgb: pick(COLORS), drag: true }); }
  }
  draw(c) {
    for (const b of this.bits) {
      if (b.drag) { b.vx *= 0.985; b.vy = b.vy * 0.985 + 4; if (b.vy > 90) b.drag = false; }
      c.save(); c.translate(b.x, b.y); c.rotate(b.r); c.scale(1, Math.abs(Math.cos(b.r * 1.3)) * 0.8 + 0.2);
      c.fillStyle = `rgb(${b.rgb})`; c.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
      c.restore();
    }
  }
}

/** "Happy Birthday to You" (public domain), as [midi note, beats] */
export const HAPPY_BIRTHDAY = [
  [67, 0.75], [67, 0.25], [69, 1], [67, 1], [72, 1], [71, 2],
  [67, 0.75], [67, 0.25], [69, 1], [67, 1], [74, 1], [72, 2],
  [67, 0.75], [67, 0.25], [79, 1], [76, 1], [72, 1], [71, 1], [69, 2],
  [77, 0.75], [77, 0.25], [76, 1], [72, 1], [74, 1], [72, 2],
];
