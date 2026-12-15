// The Carefree Ship world: free roaming, Bolt tagging along, photo walls, games, little doors
// with puzzles, and the visual side of random events (meltdown, disco, meteors, bubbles…).
import * as L from './layout.js';
import { makeCollider } from '../world/collision.js';
import { buildMapLayer } from '../world/mapRenderer.js';
import { drawBubble } from '../world/bubble.js';
import { drawLuna, lunaThruster, drawBolt, rr, heart } from '../entities/sprites.js';
import { audio } from '../core/audio.js';

const TAU = Math.PI * 2;
const PLAYER_R = 15;
const SPEED = 245;

export class CarefreeWorld {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hooks = hooks;
    this.unlocked = new Set();
    this.doorOpen = {};
    for (const d of L.DOORS) this.doorOpen[d.id] = 0;
    this.col = makeCollider((id) => this.doorOpen[id], L);
    this.player = { x: L.SPAWN.x, y: L.SPAWN.y, vx: 0, vy: 0, face: 1, moving: false, mood: 'happy', moodT: 2, say: null, celebrateT: 0 };
    this.bolt = { x: L.SPAWN.x + 40, y: L.SPAWN.y + 6, face: -1, moving: false, mood: 'happy', moodT: 0, say: null, path: null, trail: [] };
    this.exhibits = [];        // [{...EXHIBIT, photos:[{img, src, ...}]}]
    this.parts = [];
    this.bubbles = [];
    this.meteors = [];
    this.kitten = null;
    this.fx = { tint: null, dark: 0.3, darkTarget: 0.3, alarm: false, disco: false, slippery: false, flashlight: false };
    this.cam = { x: 0, y: 0 };
    this.t = 0;
    this.frozen = true;
    this.near = null;
    this.currentRoom = null;
    this.shake = 0;
    this.stars = Array.from({ length: 320 }, () => ({ x: Math.random() * 4000, y: Math.random() * 4000, z: 0.08 + Math.random() * 0.4, s: Math.random() * 1.7 + 0.3, tw: Math.random() * 6, c: Math.random() < 0.15 ? '#ffd6e8' : Math.random() < 0.2 ? '#bfe6ff' : '#fff' }));
    this.lm = document.createElement('canvas');
    this.lctx = this.lm.getContext('2d');
    const coarse = matchMedia('(pointer: coarse)').matches;
    this.map = buildMapLayer(coarse ? 1 : Math.min(1.35, devicePixelRatio || 1), L);
    this._onResize = () => this.resize();
    this.resize();
    addEventListener('resize', this._onResize);
    this.teleport(L.SPAWN.x, L.SPAWN.y);
  }

  destroy() { removeEventListener('resize', this._onResize); }

  resize() {
    const dpr = (this.dpr = Math.min(devicePixelRatio || 1, 2));
    this.W = innerWidth; this.H = innerHeight;
    this.canvas.width = this.W * dpr; this.canvas.height = this.H * dpr;
    this.canvas.style.width = this.W + 'px'; this.canvas.style.height = this.H + 'px';
    this.scale = Math.max(0.62, Math.min(1.3, Math.min(this.W, this.H) / 580));
    this.lm.width = Math.ceil(this.W / 2); this.lm.height = Math.ceil(this.H / 2);
  }

  teleport(x, y) {
    const p = this.player;
    p.x = x; p.y = y; p.vx = p.vy = 0;
    this.bolt.x = x + 40; this.bolt.y = y + 6; this.bolt.trail = []; this.bolt.path = null;
    this.cam.x = x - this.W / 2 / this.scale; this.cam.y = y - this.H / 2 / this.scale;
  }

  isLocked(d) { return !!d.lock && !this.unlocked.has(d.id); }
  setUnlocked(ids) { this.unlocked = new Set(ids); }

  // ------------------------------------------------------------------ speech + moods
  boltSay(text, mood = 'normal', dur = 4) { this.bolt.say = { text, t: dur, max: dur }; this.setBoltMood(mood, dur); audio.sfx(mood === 'sad' ? 'boltSad' : 'bolt'); }
  lunaSay(text, mood = 'happy', dur = 3.5) { this.player.say = { text, t: dur, max: dur }; this.setPlayerMood(mood, dur); audio.sfx('luna'); }
  setBoltMood(mood, dur = 3) { this.bolt.mood = mood; this.bolt.moodT = dur; }
  setPlayerMood(mood, dur = 2.5) { this.player.mood = mood; this.player.moodT = dur; }
  boltGoTo(...pts) { this.bolt.path = pts.map((p) => ({ x: p.x, y: p.y })); }
  celebrate(sec = 2) {
    this.player.celebrateT = sec;
    this.setPlayerMood('happy', sec); this.setBoltMood('happy', sec);
    this.burst(this.player.x, this.player.y - 20, '255,111,181', 20, 120, true);
  }

  // ------------------------------------------------------------------ update
  update(dt, input) {
    this.t += dt;
    const p = this.player;
    this.shake = Math.max(0, this.shake - dt * 28);
    p.celebrateT = Math.max(0, p.celebrateT - dt);
    if (p.moodT > 0 && (p.moodT -= dt) <= 0) p.mood = 'normal';
    if (p.say && (p.say.t -= dt) <= 0) p.say = null;
    this.fx.dark += (this.fx.darkTarget - this.fx.dark) * Math.min(1, dt * 2);

    const mv = this.frozen ? { x: 0, y: 0 } : input.move();
    const grip = this.fx.slippery ? 1.6 : 11;   // gravity glitch: everything floats and drifts
    p.vx += (mv.x * SPEED - p.vx) * Math.min(1, dt * grip);
    p.vy += (mv.y * SPEED - p.vy) * Math.min(1, dt * grip);
    if (!this.fx.slippery) { if (Math.abs(p.vx) < 1 && !mv.x) p.vx = 0; if (Math.abs(p.vy) < 1 && !mv.y) p.vy = 0; }
    const before = { x: p.x, y: p.y };
    if (!this.col.walkable(p.x + p.vx * dt, p.y, PLAYER_R)) p.vx *= this.fx.slippery ? -0.6 : 0.2; else p.x += p.vx * dt;
    if (!this.col.walkable(p.x, p.y + p.vy * dt, PLAYER_R)) p.vy *= this.fx.slippery ? -0.6 : 0.2; else p.y += p.vy * dt;
    p.moving = Math.hypot(p.x - before.x, p.y - before.y) > 20 * dt;
    if (Math.abs(mv.x) > 0.15) p.face = mv.x > 0 ? 1 : -1;
    if (p.moving) {
      if (Math.random() < 0.55) this.emit({ x: p.x - p.vx * 0.05 + (Math.random() - 0.5) * 6, y: p.y + 10, vx: -p.vx * 0.18 + (Math.random() - 0.5) * 18, vy: 18 + Math.random() * 18, max: 0.42, size: 2 + Math.random() * 2, rgb: '255,120,190', glow: true });
      const last = this.bolt.trail[this.bolt.trail.length - 1];
      if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 8) { this.bolt.trail.push({ x: p.x, y: p.y }); if (this.bolt.trail.length > 140) this.bolt.trail.shift(); }
    }
    const room = L.roomAt(p.x, p.y);
    if (room && room !== this.currentRoom) { this.currentRoom = room; this.hooks.onRoom?.(room); }

    this._updateBolt(dt);
    this._updateDoors(dt);
    this._updateBubbles(dt);
    this._updateKitten(dt);
    this._updateNear();
    this._ambient(dt);
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const q = this.parts[i];
      q.life += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.965; q.vy *= 0.965;
      if (q.heart) q.vy -= 12 * dt;
      if (q.life > q.max) this.parts.splice(i, 1);
    }
  }

  _updateBolt(dt) {
    const b = this.bolt, p = this.player;
    if (b.moodT > 0 && (b.moodT -= dt) <= 0) b.mood = 'normal';
    if (b.say && (b.say.t -= dt) <= 0) b.say = null;
    let tx, ty, speed = 260;
    if (b.path && b.path.length) {
      tx = b.path[0].x; ty = b.path[0].y; speed = 190;
      if (Math.hypot(tx - b.x, ty - b.y) < 4) {
        b.path.shift();
        if (!b.path.length) { b.path = null; b.moving = false; b.face = p.x > b.x ? 1 : -1; this.hooks.onBoltArrived?.(); return; }
        tx = b.path[0].x; ty = b.path[0].y;
      }
    } else {
      const tr = b.trail;
      let target = null, acc = 0;
      for (let i = tr.length - 1; i > 0; i--) { acc += Math.hypot(tr[i].x - tr[i - 1].x, tr[i].y - tr[i - 1].y); if (acc > 55) { target = tr[i - 1]; tr.splice(0, i - 1); break; } }
      if (Math.hypot(p.x - b.x, p.y - b.y) > 560) { b.x = p.x - 40 * p.face; b.y = p.y + 4; b.trail = []; }
      if (!target || Math.hypot(p.x - b.x, p.y - b.y) < 46) { b.moving = false; b.face = p.x > b.x ? 1 : -1; return; }
      tx = target.x; ty = target.y;
    }
    const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy);
    if (d < 1) { b.moving = false; return; }
    const step = Math.min(d, speed * dt);
    b.x += (dx / d) * step; b.y += (dy / d) * step;
    b.moving = step > 0.3;
    if (Math.abs(dx) > 2) b.face = dx > 0 ? 1 : -1;
  }

  _updateDoors(dt) {
    const p = this.player, b = this.bolt;
    for (const d of L.DOORS) {
      const locked = this.isLocked(d);
      const near = Math.hypot(p.x - d.cx, p.y - d.cy) < 100 || Math.hypot(b.x - d.cx, b.y - d.cy) < 70;
      const want = !locked && near ? 1 : 0;
      const before = this.doorOpen[d.id];
      this.doorOpen[d.id] += (want - before) * Math.min(1, dt * 7);
      if (before < 0.05 && this.doorOpen[d.id] >= 0.05 && want) audio.sfx('door');
    }
  }

  _updateNear() {
    const p = this.player, cands = [];
    for (const g of L.GAMES) cands.push({ type: 'game', item: g, x: g.x + 30, y: g.y + 108, r: 64 });
    for (const s of L.SPOTS) cands.push({ type: 'spot', item: s, x: s.x, y: s.y, r: s.r });
    for (const e of this.exhibits) if (e.photos.length) cands.push({ type: 'exhibit', item: e, x: e.x, y: e.y + 48, r: 80 });
    for (const d of L.DOORS) if (this.isLocked(d)) cands.push({ type: 'door', item: d, x: d.cx, y: d.cy, r: 92 });
    if (this.kitten && !this.kitten.happy) cands.push({ type: 'kitten', item: this.kitten, x: this.kitten.x, y: this.kitten.y, r: 60 });
    let best = null, bd = Infinity;
    for (const c of cands) { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d < c.r && d < bd) { best = c; bd = d; } }
    if (!best && Math.hypot(this.bolt.x - p.x, this.bolt.y - p.y) < 50) best = { type: 'bolt', x: this.bolt.x, y: this.bolt.y };
    this.near = this.frozen ? null : best;
  }

  // ------------------------------------------------------------------ events (visual side)
  spawnBubbles(n = 26) {
    const p = this.player;
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 12; k++) {
        const x = p.x + (Math.random() - 0.5) * 900, y = p.y + (Math.random() - 0.5) * 700;
        if (this.col.walkable(x, y, 10)) { this.bubbles.push({ x, y, r: 10 + Math.random() * 14, ph: Math.random() * TAU, life: 0 }); break; }
      }
    }
  }
  _updateBubbles(dt) {
    const p = this.player;
    for (let i = this.bubbles.length - 1; i >= 0; i--) {
      const b = this.bubbles[i];
      b.life += dt; b.y -= dt * 8; b.x += Math.sin(this.t * 1.5 + b.ph) * dt * 10;
      if (Math.hypot(b.x - p.x, b.y - (p.y - 10)) < b.r + 16) {
        this.bubbles.splice(i, 1);
        audio.sfx('pickup');
        for (let k = 0; k < 10; k++) { const a = Math.random() * TAU; this.emit({ x: b.x, y: b.y, vx: Math.cos(a) * 90, vy: Math.sin(a) * 90, max: 0.4, size: 1.6, rgb: '170,235,255', glow: true }); }
        this.hooks.onBubblePop?.(this.bubbles.length);
      } else if (b.life > 40) this.bubbles.splice(i, 1);
    }
  }
  spawnKitten() {
    const rooms = L.ROOMS.filter((r) => r !== this.currentRoom);
    for (let k = 0; k < 40; k++) {
      const r = rooms[Math.floor(Math.random() * rooms.length)];
      const x = r.x + 40 + Math.random() * (r.w - 80), y = r.y + 60 + Math.random() * (r.h - 100);
      if (this.col.walkable(x, y, 18)) { this.kitten = { x, y, room: r, happy: false, t: 0, face: 1, vx: 0 }; return r; }
    }
    return null;
  }
  _updateKitten(dt) {
    const k = this.kitten; if (!k) return;
    k.t += dt;
    if (k.happy) { k.leave = (k.leave || 0) + dt; if (k.leave > 6) this.kitten = null; return; }
    if (Math.random() < dt * 0.6) k.vx = (Math.random() - 0.5) * 60;
    const nx = k.x + k.vx * dt;
    if (this.col.walkable(nx, k.y, 16)) k.x = nx; else k.vx *= -1;
    if (Math.abs(k.vx) > 2) k.face = k.vx > 0 ? 1 : -1;
  }
  startMeteors(on) { this.meteorsOn = on; }

  _ambient(dt) {
    if (Math.random() < dt * 6) {
      const p = this.player;
      this.emit({ x: p.x + (Math.random() - 0.5) * 500, y: p.y + (Math.random() - 0.5) * 400, vx: (Math.random() - 0.5) * 6, vy: -4 - Math.random() * 6, max: 3 + Math.random() * 2, size: 1.2, rgb: '220,230,255', glow: true, dim: 0.25 });
    }
    // reactor steam (more of it during a meltdown)
    const rr_ = L.ROOMS.find((r) => r.id === 'reactor');
    if (Math.random() < dt * (this.fx.alarm ? 26 : 3)) {
      const a = Math.random() * TAU;
      this.emit({ x: rr_.x + 260 + Math.cos(a) * 50, y: rr_.y + 200 + Math.sin(a) * 30, vx: Math.cos(a) * 30, vy: -40 - Math.random() * 40, max: 1.4, size: 3, rgb: this.fx.alarm ? '255,120,90' : '160,255,170', glow: true, dim: 0.5 });
    }
    if (this.fx.disco && Math.random() < dt * 30) {
      const p = this.player, a = Math.random() * TAU;
      this.emit({ x: p.x + Math.cos(a) * 200, y: p.y + Math.sin(a) * 160, vx: 0, vy: -20, max: 1, size: 2.4, rgb: ['255,80,200', '80,200,255', '255,210,80', '120,255,160'][Math.floor(Math.random() * 4)], glow: true });
    }
    if (this.meteorsOn && Math.random() < dt * 5) this.meteors.push({ x: Math.random() * this.W * 1.2, y: -20, v: 500 + Math.random() * 400, len: 60 + Math.random() * 90, life: 0 });
    for (let i = this.meteors.length - 1; i >= 0; i--) { const m = this.meteors[i]; m.life += dt; m.x -= m.v * dt * 0.6; m.y += m.v * dt; if (m.y > this.H + 100) this.meteors.splice(i, 1); }
  }

  emit(o) { if (this.parts.length < 700) this.parts.push({ life: 0, ...o }); }
  burst(x, y, rgb, n = 30, speed = 150, hearts = false) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = speed * (0.3 + Math.random());
      this.emit({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, max: 0.8 + Math.random() * 0.6, size: hearts ? 0.9 + Math.random() * 0.7 : 2.2, rgb, glow: !hearts, heart: hearts });
    }
  }

  // ------------------------------------------------------------------ render
  render(dt) {
    const c = this.ctx, p = this.player, W = this.W, H = this.H, S = this.scale, t = this.t, cam = this.cam;
    const focus = this.camFocus || p;
    cam.x += (focus.x - W / 2 / S - cam.x) * Math.min(1, dt * 6);
    cam.y += (focus.y - H / 2 / S - cam.y) * Math.min(1, dt * 6);
    const shakeOn = this.hooks.shakeEnabled?.() !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sx = shakeOn ? (Math.random() - 0.5) * this.shake : 0, sy = shakeOn ? (Math.random() - 0.5) * this.shake : 0;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    const bg = c.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#050817'); bg.addColorStop(1, '#140a22');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const neb = c.createRadialGradient(W * 0.2, H * 0.8, 10, W * 0.2, H * 0.8, Math.max(W, H) * 0.7);
    neb.addColorStop(0, 'rgba(255,111,181,.12)'); neb.addColorStop(1, 'rgba(255,111,181,0)');
    c.fillStyle = neb; c.fillRect(0, 0, W, H);
    for (const s of this.stars) {
      const x = ((s.x - cam.x * s.z) % W + W) % W, y = ((s.y - cam.y * s.z) % H + H) % H;
      c.globalAlpha = 0.35 + Math.sin(t * 2 + s.tw) * 0.3; c.fillStyle = s.c; c.fillRect(x, y, s.s, s.s);
    }
    c.globalAlpha = 1;
    for (const m of this.meteors) {
      const g = c.createLinearGradient(m.x, m.y, m.x + m.len * 0.6, m.y - m.len);
      g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(255,200,240,0)');
      c.strokeStyle = g; c.lineWidth = 2; c.beginPath(); c.moveTo(m.x, m.y); c.lineTo(m.x + m.len * 0.6, m.y - m.len); c.stroke();
    }

    c.save();
    c.translate(sx, sy); c.scale(S, S); c.translate(-cam.x, -cam.y);
    c.drawImage(this.map.canvas, 0, 0, this.map.w, this.map.h);
    this._drawDoors(c);
    this._drawExhibits(c, t);
    this._drawGames(c, t);
    this._drawReactor(c, t);
    const actors = [];
    const cel = p.celebrateT > 0 || this.fx.disco;
    const floaty = this.fx.slippery ? Math.sin(t * 2) * 6 - 8 : 0;
    actors.push({ y: p.y, f: () => drawLuna(c, p.x, p.y + floaty - (cel ? Math.abs(Math.sin(t * 9)) * 10 : 0), { t, face: p.face, mood: p.mood, color: this.hooks.accent?.(), tilt: cel ? Math.sin(t * 10) * 0.8 : this.fx.slippery ? Math.sin(t * 1.3) * 0.5 : 0 }) });
    actors.push({ y: this.bolt.y + 4, f: () => drawBolt(c, this.bolt.x, this.bolt.y - (this.fx.disco ? Math.abs(Math.sin(t * 8 + 1)) * 8 : 0), { t, face: this.bolt.face, mood: this.bolt.mood, moving: this.bolt.moving, wave: this.fx.disco }) });
    if (this.kitten) actors.push({ y: this.kitten.y, f: () => drawKitten(c, this.kitten, t) });
    actors.sort((a, b) => a.y - b.y).forEach((a) => a.f());
    for (const b of this.bubbles) {
      c.save(); c.globalAlpha = Math.min(1, b.life * 2) * 0.85;
      c.strokeStyle = 'rgba(190,240,255,.9)'; c.lineWidth = 1.6; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.stroke();
      c.fillStyle = 'rgba(160,220,255,.12)'; c.fill();
      c.fillStyle = 'rgba(255,255,255,.7)'; c.beginPath(); c.arc(b.x - b.r * 0.35, b.y - b.r * 0.35, b.r * 0.18, 0, TAU); c.fill();
      c.restore();
    }
    for (const q of this.parts) if (q.heart) { c.globalAlpha = 1 - q.life / q.max; heart(c, q.x, q.y, q.size * 2, `rgb(${q.rgb})`); c.globalAlpha = 1; }
    c.restore();

    this._drawLighting(c, sx, sy);

    c.save();
    c.translate(sx, sy); c.scale(S, S); c.translate(-cam.x, -cam.y);
    c.globalCompositeOperation = 'lighter';
    this._drawGlows(c, t);
    c.globalCompositeOperation = 'source-over';
    this._drawLabels(c);
    c.restore();

    const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
    if (this.fx.alarm) { c.fillStyle = `rgba(255,30,60,${0.1 + Math.sin(t * 6) * 0.08})`; c.fillRect(0, 0, W, H); }
    if (this.fx.disco) { c.fillStyle = `hsla(${(t * 120) % 360},90%,60%,.10)`; c.fillRect(0, 0, W, H); }
    if (!this.frozen) this._drawArrows(c);
  }

  _drawDoors(c) {
    for (const d of L.DOORS) {
      const o = this.doorOpen[d.id], locked = this.isLocked(d);
      c.save();
      c.fillStyle = '#5d6485';
      if (d.horiz) { c.fillRect(d.x - 4, d.y - 6, d.w + 8, 6); c.fillRect(d.x - 4, d.y + d.h, d.w + 8, 6); }
      else { c.fillRect(d.x - 6, d.y - 4, 6, d.h + 8); c.fillRect(d.x + d.w, d.y - 4, 6, d.h + 8); }
      c.fillStyle = locked ? '#4a3a5a' : '#3a4466'; c.strokeStyle = '#0a0b15'; c.lineWidth = 1.5;
      if (d.horiz) {
        const half = d.h / 2, gap = half * o;
        c.fillRect(d.x, d.y - gap, d.w, half); c.strokeRect(d.x, d.y - gap, d.w, half);
        c.fillRect(d.x, d.y + half + gap, d.w, half); c.strokeRect(d.x, d.y + half + gap, d.w, half);
      } else {
        const half = d.w / 2, gap = half * o;
        c.fillRect(d.x - gap, d.y, half, d.h); c.strokeRect(d.x - gap, d.y, half, d.h);
        c.fillRect(d.x + half + gap, d.y, half, d.h); c.strokeRect(d.x + half + gap, d.y, half, d.h);
      }
      if (locked) {
        // a little puzzle panel glowing on the door
        c.fillStyle = '#120a1e'; rr(c, d.cx - 12, d.cy - 10, 24, 20, 4); c.fill();
        c.strokeStyle = `rgba(255,210,74,${0.6 + Math.sin(this.t * 4) * 0.3})`; c.lineWidth = 1.5; c.stroke();
        c.fillStyle = '#ffd24a'; c.font = '800 12px Orbitron, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('?', d.cx, d.cy + 1);
      }
      c.restore();
    }
  }

  _drawExhibits(c, t) {
    for (const e of this.exhibits) {
      const n = e.photos.length; if (!n) continue;
      const gap = 14, fh = 64;
      const widths = e.photos.map((ph) => Math.max(40, Math.min(110, fh * 0.86 * ph.ratio)));
      const total = widths.reduce((a, b) => a + b, 0) + gap * (n - 1);
      let x = e.x - total / 2;
      e.photos.forEach((ph, i) => {
        const w = widths[i], y = e.y - 56;
        c.save();
        c.fillStyle = 'rgba(0,0,0,.45)'; rr(c, x + 3, y + 4, w, fh, 3); c.fill();
        c.fillStyle = '#d9b45a'; rr(c, x - 3, y - 3, w + 6, fh + 6, 3); c.fill();
        c.fillStyle = '#0b0c14'; c.fillRect(x, y, w, fh);
        if (ph.img) {
          const iw = ph.img.naturalWidth, ih = ph.img.naturalHeight, k = Math.max(w / iw, fh / ih);
          const sw = w / k, sh = fh / k;
          c.drawImage(ph.img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, fh);
        }
        c.fillStyle = 'rgba(255,255,255,.08)'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w * 0.5, y); c.lineTo(x, y + fh * 0.6); c.closePath(); c.fill();
        c.restore();
        x += w + gap;
      });
      // a tiny gold plaque
      c.fillStyle = '#b8923f'; rr(c, e.x - 16, e.y + 12, 32, 7, 2); c.fill();
    }
  }

  _drawGames(c, t) {
    for (const g of L.GAMES) {
      // animated screen
      const sx = g.x + 7, sy = g.y + 6, sw = 46, sh = 32;
      c.save(); c.beginPath(); c.rect(sx, sy, sw, sh); c.clip();
      c.fillStyle = '#05060d'; c.fillRect(sx, sy, sw, sh);
      if (g.id === 'catcher') { for (let i = 0; i < 4; i++) { const yy = sy + ((t * 30 + i * 11) % sh); c.fillStyle = '#ffd24a'; c.fillRect(sx + 6 + i * 10, yy, 3, 3); } c.fillStyle = '#ff6fb5'; c.fillRect(sx + 16 + Math.sin(t * 2) * 10, sy + sh - 5, 12, 3); }
      else if (g.id === 'match') { for (let i = 0; i < 6; i++) { c.fillStyle = (Math.floor(t * 2) + i) % 5 === 0 ? '#ff6fb5' : '#2a3e66'; c.fillRect(sx + 4 + (i % 3) * 14, sy + 4 + Math.floor(i / 3) * 14, 11, 11); } }
      else if (g.id === 'whack') { for (let i = 0; i < 6; i++) { const on = Math.floor(t * 3 + i * 7) % 6 === 0; c.fillStyle = on ? '#46f0a0' : '#13263a'; c.beginPath(); c.arc(sx + 9 + (i % 3) * 14, sy + 10 + Math.floor(i / 3) * 13, 4.5, 0, TAU); c.fill(); } }
      else { const k = Math.floor(t * 2.5) % 4; ['#ff4d6a', '#36e2ff', '#ffd24a', '#46f0a0'].forEach((col, i) => { c.fillStyle = col; c.globalAlpha = i === k ? 1 : 0.3; c.fillRect(sx + 4 + (i % 2) * 20, sy + 3 + Math.floor(i / 2) * 14, 18, 12); }); c.globalAlpha = 1; }
      c.restore();
      c.fillStyle = 'rgba(255,255,255,.75)'; c.font = '700 8px Orbitron, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(g.name.toUpperCase(), g.x + 30, g.y + 92);
    }
  }

  _drawReactor(c, t) {
    const r = L.ROOMS.find((q) => q.id === 'reactor');
    const x = r.x + 260, y = r.y + 210, a = this.fx.alarm;
    c.save(); c.translate(x, y);
    c.fillStyle = a ? `rgba(255,${80 + Math.sin(t * 8) * 40},60,.9)` : `rgba(90,255,140,${0.55 + Math.sin(t * 2) * 0.2})`;
    c.beginPath(); c.arc(0, 0, 22 + Math.sin(t * (a ? 9 : 2)) * 3, 0, TAU); c.fill();
    c.rotate(t * (a ? 3 : 0.6));
    c.strokeStyle = a ? '#ff4d6a' : '#46f0a0'; c.lineWidth = 3;
    for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(0, 0, 30, i * TAU / 3, i * TAU / 3 + 1.2); c.stroke(); }
    c.restore();
  }

  _drawLighting(c, sx, sy) {
    const k = 0.5, S = this.scale, cam = this.cam, lc = this.lctx;
    const toS = (x, y) => [((x - cam.x) * S + sx) * k, ((y - cam.y) * S + sy) * k];
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, this.lm.width, this.lm.height);
    lc.fillStyle = `rgba(2,3,12,${this.fx.dark})`; lc.fillRect(0, 0, this.lm.width, this.lm.height);
    lc.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => {
      const [X, Y] = toS(x, y), R = r * S * k;
      if (X < -R || Y < -R || X > this.lm.width + R || Y > this.lm.height + R) return;
      const g = lc.createRadialGradient(X, Y, 0, X, Y, R);
      g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.5, `rgba(0,0,0,${a * 0.7})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g; lc.beginPath(); lc.arc(X, Y, R, 0, TAU); lc.fill();
    };
    const p = this.player, dark = this.fx.darkTarget > 0.6;
    hole(p.x, p.y, dark ? 170 : 320, 1);
    if (this.fx.flashlight) hole(this.bolt.x + this.bolt.face * 90, this.bolt.y - 20, 150, 0.95);
    if (!dark) for (const r of L.ROOMS) hole(r.x + r.w / 2, r.y + r.h / 2, Math.max(r.w, r.h) * 0.6, 0.75);
    for (const e of this.exhibits) if (e.photos.length) hole(e.x, e.y - 20, 110, 0.85);
    for (const g of L.GAMES) hole(g.x + 30, g.y + 40, 90, 0.7);
    c.drawImage(this.lm, 0, 0, this.W, this.H);
  }

  _glow(c, x, y, r, rgb, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }

  _drawGlows(c, t) {
    const p = this.player;
    for (const r of L.ROOMS) this._glow(c, r.x + r.w / 2, r.y + r.h / 2, Math.max(r.w, r.h) * 0.5, this.fx.disco ? `${Math.floor(128 + 127 * Math.sin(t * 3 + r.x))},120,${Math.floor(128 + 127 * Math.cos(t * 2 + r.y))}` : r.lamp, 0.07);
    for (const g of L.GAMES) this._glow(c, g.x + 30, g.y + 24, 50, '180,120,255', 0.22 + Math.sin(t * 4 + g.x) * 0.06);
    for (const e of this.exhibits) if (e.photos.length) this._glow(c, e.x, e.y - 24, 70, '255,214,150', 0.14);
    for (const b of this.map.blinkers) if (Math.sin(t * b.rate + b.ph) > 0) { c.fillStyle = `rgba(${b.rgb},1)`; c.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size); this._glow(c, b.x, b.y, b.size * 4, b.rgb, 0.45); }
    const rx = L.ROOMS.find((q) => q.id === 'reactor');
    this._glow(c, rx.x + 260, rx.y + 210, this.fx.alarm ? 200 : 120, this.fx.alarm ? '255,60,60' : '90,255,140', this.fx.alarm ? 0.35 + Math.sin(t * 8) * 0.15 : 0.18);
    if (this.kitten && !this.kitten.happy) this._glow(c, this.kitten.x, this.kitten.y - 10, 50, '255,210,74', 0.3 + Math.sin(t * 4) * 0.1);
    lunaThruster(c, p.x, p.y, { t, moving: p.moving });
    this._glow(c, this.bolt.x + 12 * this.bolt.face, this.bolt.y - 47, 10, '255,210,80', 0.45);
    if (this.fx.flashlight) this._glow(c, this.bolt.x + this.bolt.face * 70, this.bolt.y - 20, 110, '255,240,200', 0.25);
    for (const q of this.parts) if (q.glow) { const a = (1 - q.life / q.max) * (q.dim || 0.9); this._glow(c, q.x, q.y, q.size * 3, q.rgb, a); }
  }

  _drawLabels(c) {
    const n = this.near;
    const label = n ? this.hooks.promptFor?.(n) : null;
    let prompt = null;
    if (label) {
      c.font = '700 12px Rajdhani, sans-serif';
      const pw = c.measureText(label).width + 40;
      const yOff = n.type === 'bolt' ? 92 : n.type === 'exhibit' ? 130 : n.type === 'game' ? 150 : 56;
      prompt = { x: n.x - pw / 2, y: n.y - yOff, w: pw, h: 22 };
    }
    const avoid = prompt ? [prompt] : [];
    for (const [who, o, tip] of [['bolt', this.bolt, this.bolt.y - 56], ['luna', this.player, this.player.y - 46]]) {
      if (!o.say) continue;
      const a = Math.min(1, o.say.t * 3, (o.say.max - o.say.t) * 6);
      avoid.push(drawBubble(c, { x: o.x, tipY: tip, text: o.say.text, alpha: a, who, avoid }));
    }
    if (prompt) {
      const { x, y, w } = prompt;
      const keyTxt = matchMedia('(pointer: coarse)').matches ? 'USE' : 'E';
      c.fillStyle = 'rgba(6,12,22,.9)'; rr(c, x, y, w, 22, 4); c.fill();
      c.strokeStyle = 'rgba(54,226,255,.7)'; c.lineWidth = 1.2; c.stroke();
      c.fillStyle = '#36e2ff'; rr(c, x + 4, y + 4, 22, 14, 3); c.fill();
      c.fillStyle = '#04121c'; c.font = '800 9px Orbitron, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(keyTxt, x + 15, y + 11.5);
      c.fillStyle = '#eaf6ff'; c.font = '700 12px Rajdhani, sans-serif'; c.textAlign = 'left';
      c.fillText(label, x + 31, y + 11.5);
    }
  }

  _drawArrows(c) {
    const targets = this.hooks.targets?.() || [];
    const W = this.W, H = this.H, S = this.scale, cam = this.cam, p = this.player, m = 40;
    const psx = (p.x - cam.x) * S, psy = (p.y - cam.y) * S;
    for (const tg of targets) {
      const sx = (tg.x - cam.x) * S, sy = (tg.y - cam.y) * S;
      if (sx > m && sx < W - m && sy > m + 60 && sy < H - m - 60) continue;
      const ang = Math.atan2(sy - psy, sx - psx);
      const kk = Math.min((W / 2 - m) / Math.abs(Math.cos(ang) || 1e-6), (H / 2 - m - 40) / Math.abs(Math.sin(ang) || 1e-6));
      c.save(); c.translate(W / 2 + Math.cos(ang) * kk, H / 2 + Math.sin(ang) * kk); c.rotate(ang);
      c.fillStyle = tg.color || '#ffd24a'; c.strokeStyle = '#04060d'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, -10); c.lineTo(-3, 0); c.lineTo(-8, 10); c.closePath(); c.fill(); c.stroke();
      c.restore();
    }
  }

  /** top-down map (minimap + the big ship directory) */
  drawMap(c, w, h, { labels = false } = {}) {
    const k = Math.min(w / L.WORLD.w, h / L.WORLD.h), ox = (w - L.WORLD.w * k) / 2, oy = (h - L.WORLD.h * k) / 2;
    const X = (x) => ox + x * k, Y = (y) => oy + y * k;
    c.clearRect(0, 0, w, h);
    c.fillStyle = 'rgba(4,8,18,.85)'; c.fillRect(0, 0, w, h);
    for (const hl of L.HALLS) { c.fillStyle = '#2a3150'; c.fillRect(X(hl.x), Y(hl.y), hl.w * k, hl.h * k); }
    for (const r of L.ROOMS) {
      c.fillStyle = r === this.currentRoom ? '#3a4a7a' : '#262d4a'; c.fillRect(X(r.x), Y(r.y), r.w * k, r.h * k);
      c.strokeStyle = 'rgba(160,200,255,.35)'; c.lineWidth = 1; c.strokeRect(X(r.x), Y(r.y), r.w * k, r.h * k);
      if (labels) { c.fillStyle = 'rgba(230,240,255,.85)'; c.font = `700 ${Math.max(9, 34 * k)}px Rajdhani, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(r.name, X(r.x + r.w / 2), Y(r.y + r.h / 2)); }
    }
    for (const d of L.DOORS) if (this.isLocked(d)) { c.fillStyle = '#ffd24a'; c.fillRect(X(d.cx) - 2, Y(d.cy) - 2, 4, 4); }
    for (const g of L.GAMES) { c.fillStyle = '#c084ff'; c.beginPath(); c.arc(X(g.x + 30), Y(g.y + 40), labels ? 5 : 2.5, 0, TAU); c.fill(); }
    if (this.kitten && !this.kitten.happy) { c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(X(this.kitten.x), Y(this.kitten.y), 3, 0, TAU); c.fill(); }
    c.fillStyle = '#ff6fb5'; c.beginPath(); c.arc(X(this.player.x), Y(this.player.y), labels ? 5 : 3, 0, TAU); c.fill();
  }
}

function drawKitten(c, k, t) {
  c.save(); c.translate(k.x, k.y); c.scale(k.face, 1);
  c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(0, 4, 14, 4, 0, 0, TAU); c.fill();
  const bob = k.happy ? Math.abs(Math.sin(t * 10)) * 4 : 0;
  c.translate(0, -bob);
  c.fillStyle = '#f2a65a';
  c.beginPath(); c.ellipse(0, -8, 13, 9, 0, 0, TAU); c.fill();                    // body
  c.beginPath(); c.arc(11, -17, 8, 0, TAU); c.fill();                               // head
  c.beginPath(); c.moveTo(6, -22); c.lineTo(8, -30); c.lineTo(12, -24); c.fill();   // ears
  c.beginPath(); c.moveTo(13, -24); c.lineTo(17, -30); c.lineTo(18, -21); c.fill();
  c.strokeStyle = '#f2a65a'; c.lineWidth = 3; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-12, -10); c.quadraticCurveTo(-22, -20 + Math.sin(t * 4) * 5, -16, -28); c.stroke(); // tail
  c.fillStyle = '#201018'; c.fillRect(12, -19, 2, 2.5); c.fillRect(16, -19, 2, 2.5);
  c.fillStyle = 'rgba(80,200,255,.35)'; c.beginPath(); c.arc(11, -18, 11, 0, TAU); c.fill(); // tiny space helmet
  c.strokeStyle = 'rgba(200,240,255,.8)'; c.lineWidth = 1.2; c.stroke();
  c.restore();
}
