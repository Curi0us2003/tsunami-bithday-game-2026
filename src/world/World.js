// The explorable ship: movement, companion, doors, drones, interactables, lighting, particles.
// Game (src/game.js) drives level logic through `hooks` and the public methods below.
import { ROOMS, HALLS, DOORS, STATIONS, DRONE_ROUTES, SPARK_SPOTS, WORLD, WALK, ARCHIVE_TERMINAL, KEEPSAKES, roomAt } from './shipMap.js';
import { makeCollider } from './collision.js';
import { buildMapLayer } from './mapRenderer.js';
import { drawLuna, lunaThruster, drawBolt, drawDrone, rr, heart } from '../entities/sprites.js';
import { audio } from '../core/audio.js';
import { drawBubble } from './bubble.js';
import { Reactor, REACTIONS, posed, dizzyStars, LUNA_PIVOT, BOLT_PIVOT } from '../entities/reactions.js';
import { Fireworks, Confetti } from '../entities/party.js';

const TAU = Math.PI * 2;
const PLAYER_R = 15;
const SPEED = 235;

// light presets per story phase
const LIGHT = {
  emergency: { dark: 0.86, lamp: 0.42, tint: '255,60,70', pulse: true },
  dim: { dark: 0.8, lamp: 0.5, tint: null },
  normal: { dark: 0.66, lamp: 0.6, tint: null },
  core: { dark: 0.72, lamp: 0.55, tint: '255,111,181' },
  restored: { dark: 0.16, lamp: 0.9, tint: '255,214,170' },
};

export class World {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hooks = hooks;
    this.doorOpen = {};
    for (const d of DOORS) this.doorOpen[d.id] = 0;
    this.col = makeCollider((id) => this.doorOpen[id]);
    this.player = { x: 290, y: 700, vx: 0, vy: 0, face: 1, moving: false, mood: 'normal', moodT: 0, invuln: 0 };
    this.bolt = { x: 330, y: 700, face: -1, moving: false, mood: 'normal', moodT: 0, say: null, path: null, trail: [], point: null, sniff: null, noticed: new Set() };
    this.keepsakes = KEEPSAKES.map((k) => ({ ...k, revealed: false, found: false }));
    this.roomLamp = ROOMS.map(() => 1);
    this.reboot = null;
    this.camFocus = null;
    this.drones = [];
    this.parts = [];
    this.collectibles = [];
    this.level = 0;
    this.stationState = {};     // stationKey -> 'active' | 'done' | 'offline'
    this.light = { ...LIGHT.emergency };
    this.lightTarget = LIGHT.emergency;
    this.cam = { x: 0, y: 0 };
    this.shake = 0;
    this.flash = 0;
    this.danger = 0;
    this.t = 0;
    this.frozen = true;
    this.currentRoom = null;
    this.near = null;
    this.diff = null;
    this.lockedNag = 0;
    this._initReactor();
    this.party = false;            // her birthday: hats, fireworks, confetti
    this.fw = new Fireworks();
    this.confetti = new Confetti();
    this.stars = Array.from({ length: 280 }, () => ({ x: Math.random() * 4000, y: Math.random() * 4000, z: 0.08 + Math.random() * 0.4, s: Math.random() * 1.7 + 0.3, tw: Math.random() * 6, c: Math.random() < 0.12 ? '#ffd6e8' : Math.random() < 0.2 ? '#bfe6ff' : '#fff' }));
    this.lm = document.createElement('canvas');
    this.lctx = this.lm.getContext('2d');
    const coarse = matchMedia('(pointer: coarse)').matches;
    this.map = buildMapLayer(coarse ? 1 : Math.min(1.35, devicePixelRatio || 1));
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  resize() {
    const dpr = (this.dpr = Math.min(devicePixelRatio || 1, 2));
    this.W = innerWidth; this.H = innerHeight;
    this.canvas.width = this.W * dpr; this.canvas.height = this.H * dpr;
    this.canvas.style.width = this.W + 'px'; this.canvas.style.height = this.H + 'px';
    this.scale = Math.max(0.62, Math.min(1.3, Math.min(this.W, this.H) / 580));
    this.lm.width = Math.ceil(this.W / 2); this.lm.height = Math.ceil(this.H / 2);
  }

  // ------------------------------------------------------------------ setup
  /** (Re)configure the ship for a level. */
  setLevel(level, diff, { spawn, lightPhase, keepPosition } = {}) {
    this.level = level;
    this.diff = diff;
    if (!keepPosition && spawn) this.teleport(spawn.x, spawn.y);
    for (const d of DOORS) if (level < d.unlock) this.doorOpen[d.id] = 0;
    this.drones = level >= 8 ? [] : DRONE_ROUTES
      .filter((r) => r.tier <= diff.droneTier && r.minLevel <= level)
      .map((r, i) => this._makeDrone(r, i));
    this.setLight(lightPhase || 'normal', true);
  }

  setLight(phase, instant) {
    this.lightTarget = LIGHT[phase] || LIGHT.normal;
    if (instant) this.light = { ...this.lightTarget };
  }

  teleport(x, y) {
    const p = this.player;
    p.x = x; p.y = y; p.vx = p.vy = 0;
    this.bolt.x = x + 40; this.bolt.y = y + 6; this.bolt.trail = [];
    this.cam.x = x - this.W / 2 / this.scale; this.cam.y = y - this.H / 2 / this.scale;
  }

  _makeDrone(r, i) {
    const pts = r.route.map(([x, y]) => ({ x, y }));
    const a = pts[1 % pts.length];
    return { route: pts, i: 1 % pts.length, x: pts[0].x, y: pts[0].y, dir: Math.atan2(a.y - pts[0].y, a.x - pts[0].x), baseDir: 0, mode: 'patrol', alert: 0, lost: 0, wait: 0, stuck: 0, q: 0, lastX: 0, lastY: 0, spin: i * 1.7 };
  }

  resetDrones() { this.drones = this.drones.map((d, i) => this._makeDrone({ route: d.route.map((p) => [p.x, p.y]) }, i)); }

  /** collectibles: [{id, x, y, kind:'clue'|'evidence', title, read}] */
  setCollectibles(list) { this.collectibles = list; }
  setKeepsakesFound(ids) { for (const k of this.keepsakes) { k.found = ids.includes(k.id); k.revealed = k.found; } }
  celebrate(sec = 2.6) {
    this.player.celebrateT = sec;
    this.setPlayerMood('happy', sec);
    this.setBoltMood('happy', sec);
    this.burst(this.player.x, this.player.y - 20, '255,111,181', 22, 120, true);
    this.burst(this.bolt.x, this.bolt.y - 30, '255,210,80', 16, 110);
  }
  /** Scene 1 of the ending: rooms light up one by one, starting at the Memory Core. */
  rebootLights() {
    const core = { x: 1150, y: 1440 };
    this.roomLamp = ROOMS.map(() => 0.04);
    this.reboot = { t: 0, order: ROOMS.map((r, i) => [i, Math.hypot(r.x + r.w / 2 - core.x, r.y + r.h / 2 - core.y)]).sort((a, b) => a[1] - b[1]).map(([i]) => i), lit: new Set() };
    this.setLight('restored');
    this.light.dark = 0.9;
  }
  setStations(map) { this.stationState = map; }

  boltSay(text, mood = 'normal', dur = 4) {
    this.bolt.say = { text, t: dur, max: dur };
    this.setBoltMood(mood, dur);
    audio.sfx(mood === 'sad' ? 'boltSad' : 'bolt');
  }
  /** Luna's own speech bubble (pink) */
  lunaSay(text, mood = 'happy', dur = 3.5) {
    this.player.say = { text, t: dur, max: dur };
    this.setPlayerMood(mood, dur);
    audio.sfx('luna');
  }
  setBoltMood(mood, dur = 3) { this.bolt.mood = mood; this.bolt.moodT = dur; }
  setPlayerMood(mood, dur = 2.5) { this.player.mood = mood; this.player.moodT = dur; }
  /** scripted walk through waypoints; hooks.onBoltArrived fires at the end */
  boltGoTo(...pts) { this.bolt.path = pts.map((p) => ({ x: p.x, y: p.y })); }


  // ------------------------------------------------------------------ click reactions (kisses, faints…)
  _initReactor() {
    this.reactor = new Reactor({
      say: (who, text) => { const d = Math.min(3.4, 1.5 + text.length * 0.05); if (who === 'luna') this.lunaSay(text, 'happy', d); else this.boltSay(text, 'happy', d); },
      fx: (kind, who) => {
        const p = this.player, b = this.bolt;
        const at = who === 'luna' ? { x: p.x, y: p.y - 26 } : who === 'bolt' ? { x: b.x, y: b.y - 40 } : { x: (p.x + b.x) / 2, y: (p.y + b.y) / 2 - 40 };
        if (kind === 'hearts' || kind === 'bigheart') { this.burst(at.x, at.y, '255,111,181', kind === 'bigheart' ? 26 : 12, 80, true); audio.sfx('found'); }
        else if (kind === 'puff') { this.burst(at.x, at.y, '235,240,255', 22, 140); audio.sfx('whoosh'); }
        else if (kind === 'sparks' || kind === 'stars') this.burst(at.x, at.y, '255,210,74', 14, 110);
        else if (kind === 'notes' || kind === 'zzz') this.burst(at.x, at.y, kind === 'notes' ? '255,210,80' : '190,230,255', 6, 40);
      },
    });
  }
  /** who: 'luna' | 'bolt' (or a reaction name) */
  react(who) { return REACTIONS[who] ? (this.reactor.start(who), who) : this.reactor.click(who); }
  /** which robot is under a screen point (for clicks) */
  robotAtScreen(sx, sy) {
    const S = this.scale, x = this.cam.x + sx / S, y = this.cam.y + sy / S;
    if (Math.hypot(x - this.player.x, y - (this.player.y - 6)) < 26) return 'luna';
    if (Math.hypot(x - this.bolt.x, y - (this.bolt.y - 18)) < 30) return 'bolt';
    return null;
  }

  // ------------------------------------------------------------------ update
  update(dt, input) {
    this.t += dt;
    const p = this.player, D = this.diff || {};
    this.flash = Math.max(0, this.flash - dt * 1.6);
    this.shake = Math.max(0, this.shake - dt * 28);
    p.invuln = Math.max(0, p.invuln - dt);
    p.celebrateT = Math.max(0, (p.celebrateT || 0) - dt);
    if (this.reboot) {
      const R = this.reboot; R.t += dt;
      R.order.forEach((ri, k) => {
        const on = R.t > 0.4 + k * 0.6;
        this.roomLamp[ri] += ((on ? 1 : 0.04) - this.roomLamp[ri]) * Math.min(1, dt * 3);
        if (on && !R.lit.has(ri)) { R.lit.add(ri); audio.sfx('hum'); const r = ROOMS[ri]; this.burst(r.x + r.w / 2, r.y + r.h / 2, '255,214,170', 14, 160); }
      });
      if (R.t > 0.4 + R.order.length * 0.6 + 1) { this.reboot = null; this.roomLamp = ROOMS.map(() => 1); }
    }
    if (p.moodT > 0 && (p.moodT -= dt) <= 0) p.mood = 'normal';
    if (p.say && (p.say.t -= dt) <= 0) p.say = null;
    // lights ease toward target
    const L = this.light, T = this.lightTarget;
    L.dark += (T.dark - L.dark) * Math.min(1, dt * (this.reboot ? 0.35 : 1.4));
    L.lamp += (T.lamp - L.lamp) * Math.min(1, dt * 1.4);
    L.tint = T.tint; L.pulse = T.pulse;

    // ---- player
    let mv = { x: 0, y: 0 };
    if (!this.frozen) mv = input.move();
    p.vx += (mv.x * SPEED - p.vx) * Math.min(1, dt * 11);
    p.vy += (mv.y * SPEED - p.vy) * Math.min(1, dt * 11);
    if (Math.abs(p.vx) < 1 && !mv.x) p.vx = 0;
    if (Math.abs(p.vy) < 1 && !mv.y) p.vy = 0;
    const before = { x: p.x, y: p.y };
    if (!this.col.walkable(p.x + p.vx * dt, p.y, PLAYER_R)) p.vx *= 0.2; else p.x += p.vx * dt;
    if (!this.col.walkable(p.x, p.y + p.vy * dt, PLAYER_R)) p.vy *= 0.2; else p.y += p.vy * dt;
    p.moving = Math.hypot(p.x - before.x, p.y - before.y) > 20 * dt;
    if (Math.abs(mv.x) > 0.15) p.face = mv.x > 0 ? 1 : -1;
    if (p.moving) {
      this.hooks.onMove?.(Math.hypot(p.x - before.x, p.y - before.y));
      if (Math.random() < 0.55) this.emit({ x: p.x - p.vx * 0.05 + (Math.random() - 0.5) * 6, y: p.y + 10, vx: -p.vx * 0.18 + (Math.random() - 0.5) * 18, vy: 18 + Math.random() * 18, max: 0.42, size: 2 + Math.random() * 2, rgb: '255,120,190', glow: true });
      const last = this.bolt.trail[this.bolt.trail.length - 1];
      if (!last || Math.hypot(last.x - p.x, last.y - p.y) > 8) { this.bolt.trail.push({ x: p.x, y: p.y }); if (this.bolt.trail.length > 120) this.bolt.trail.shift(); }
    }

    // ---- room tracking
    const room = roomAt(p.x, p.y);
    if (room && room !== this.currentRoom) { this.currentRoom = room; this.hooks.onRoom?.(room); }

    this.reactor.update(dt);
    this._updateBolt(dt);
    this._updateDoors(dt);
    if (!this.frozen) this._updateDrones(dt);
    this._updateNear();
    this._ambient(dt);
    this._updateParticles(dt);
  }

  _updateBolt(dt) {
    const b = this.bolt, p = this.player;
    if (b.moodT > 0 && (b.moodT -= dt) <= 0) b.mood = 'normal';
    if (b.say && (b.say.t -= dt) <= 0) b.say = null;
    let tx, ty, speed = 250;
    if (b.path && b.path.length) {
      tx = b.path[0].x; ty = b.path[0].y; speed = 165;
      if (Math.hypot(tx - b.x, ty - b.y) < 4) {
        b.path.shift();
        if (!b.path.length) {
          b.path = null; b.moving = false;
          if (b.sniff) { const k = b.sniff; b.sniff = null; k.revealed = true; this.setBoltMood('surprised', 2); this.hooks.onKeepsakeRevealed?.(k); return; }
          this.hooks.onBoltArrived?.(); return;
        }
        tx = b.path[0].x; ty = b.path[0].y;
      }
    } else {
      // follow the breadcrumb trail ~55px behind the player
      const tr = b.trail;
      let target = null, acc = 0;
      for (let i = tr.length - 1; i > 0; i--) { acc += Math.hypot(tr[i].x - tr[i - 1].x, tr[i].y - tr[i - 1].y); if (acc > 55) { target = tr[i - 1]; tr.splice(0, i - 1); break; } }
      if (Math.hypot(p.x - b.x, p.y - b.y) > 520) { b.x = p.x - 40 * p.face; b.y = p.y + 4; b.trail = []; }
      if (!this.frozen && !b.sniff) {
        // a hidden keepsake nearby? he rolls over to investigate
        const k = this.keepsakes.find((q) => !q.revealed && !q.found && roomAt(q.x, q.y) === this.currentRoom && Math.hypot(q.x - p.x, q.y - p.y) < 240);
        if (k) { b.sniff = k; b.path = [{ x: k.x + (b.x < k.x ? -26 : 26), y: k.y + 4 }]; this.setBoltMood('think', 2); return; }
      }
      // point at an active mission console he can see
      b.point = null;
      if (!this.frozen) {
        for (const [key, st] of Object.entries(this.stationState)) {
          const s = STATIONS[key];
          if (st !== 'active' || !s) continue;
          const d = Math.hypot(s.x - b.x, s.y - b.y);
          if (d < 300 && Math.hypot(s.x - p.x, s.y - p.y) > 90) {
            b.point = Math.atan2(s.y - b.y, s.x - b.x);
            const tag = this.level + ':' + key;
            if (!b.noticed.has(tag)) { b.noticed.add(tag); this.hooks.onBoltNotice?.(key); }
            break;
          }
        }
      }
      if (!target) { b.moving = false; b.face = b.point != null ? (Math.cos(b.point) >= 0 ? 1 : -1) : p.x > b.x ? 1 : -1; return; }
      tx = target.x; ty = target.y;
      if (Math.hypot(p.x - b.x, p.y - b.y) < 46) { b.moving = false; b.face = p.x > b.x ? 1 : -1; return; }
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
    for (const d of DOORS) {
      const unlocked = this.level >= d.unlock;
      const near = Math.hypot(p.x - d.cx, p.y - d.cy) < 95 || Math.hypot(b.x - d.cx, b.y - d.cy) < 70;
      const want = unlocked && near ? 1 : 0;
      const before = this.doorOpen[d.id];
      this.doorOpen[d.id] += (want - before) * Math.min(1, dt * 7);
      if (before < 0.05 && this.doorOpen[d.id] >= 0.05 && want) audio.sfx('door');
      if (!unlocked && Math.hypot(p.x - d.cx, p.y - d.cy) < 70 && this.t > this.lockedNag) {
        this.lockedNag = this.t + 4;
        audio.sfx('locked');
        this.hooks.onLockedDoor?.(d);
      }
    }
  }

  _seesPlayer(s) {
    const p = this.player, D = this.diff;
    if (p.invuln > 0 || this.frozen) return false;
    const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
    if (d < 46) return this.col.clearLine(s.x, s.y, p.x, p.y);
    if (d > D.coneRange) return false;
    let a = Math.atan2(dy, dx) - s.dir; while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU;
    if (Math.abs(a) > 0.6) return false;
    return this.col.clearLine(s.x, s.y, p.x, p.y);
  }

  _turn(s, target, rate, dt) {
    let d = target - s.dir; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU;
    s.dir += Math.max(-rate * dt, Math.min(rate * dt, d));
  }

  _moveTo(o, tx, ty, speed, dt) {
    const dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy);
    if (d < 0.5) return 0;
    const step = Math.min(d, speed * dt);
    return this.col.slide(o, (dx / d) * step, (dy / d) * step, 13);
  }

  _updateDrones(dt) {
    const p = this.player, D = this.diff;
    if (!D) return;
    const pSpeed = 72 * D.droneSpeed, cSpeed = 188 * D.droneSpeed;
    for (const s of this.drones) {
      const sees = this._seesPlayer(s);
      s.q = Math.max(0, s.q - dt);
      if (s.mode === 'chase') {
        if (sees) { s.lastX = p.x; s.lastY = p.y; s.lost = 0; } else s.lost += dt;
        const moved = this._moveTo(s, s.lastX, s.lastY, cSpeed, dt);
        this._turn(s, Math.atan2(s.lastY - s.y, s.lastX - s.x), 9, dt);
        if (!sees) {
          s.stuck = moved < 0.3 ? s.stuck + dt : 0;
          if (s.lost > 2.6 || s.stuck > 1) {
            s.mode = 'return'; s.lost = 0; s.stuck = 0; s.alert = 0; s.q = 1.6;
            let bi = 0, bd = Infinity;
            s.route.forEach((w, i) => { const d = Math.hypot(w.x - s.x, w.y - s.y); if (d < bd && this.col.clearLine(s.x, s.y, w.x, w.y)) { bd = d; bi = i; } });
            s.i = bi;
          }
        }
      } else {
        if (sees && D.droneChase) {
          s.alert += dt / D.alertTime;
          this._turn(s, Math.atan2(p.y - s.y, p.x - s.x), 6, dt);
          if (s.alert >= 1) { s.mode = 'chase'; s.lastX = p.x; s.lastY = p.y; s.lost = 0; audio.sfx('alarm'); this.hooks.onSpotted?.(); }
          continue;
        }
        s.alert = Math.max(0, s.alert - dt * 0.6);
        if (s.mode === 'return') {
          const w = s.route[s.i];
          const moved = this._moveTo(s, w.x, w.y, pSpeed * 1.4, dt);
          this._turn(s, Math.atan2(w.y - s.y, w.x - s.x), 5, dt);
          s.stuck = moved < 0.3 ? s.stuck + dt : 0;
          if (Math.hypot(w.x - s.x, w.y - s.y) < 3) s.mode = 'patrol';
          if (s.stuck > 1.2) { s.x = s.route[0].x; s.y = s.route[0].y; s.i = 1 % s.route.length; s.mode = 'patrol'; s.stuck = 0; }
        } else if (s.wait > 0) {
          s.wait -= dt;
          this._turn(s, s.baseDir + Math.sin((1 - s.wait) * 4) * 0.9, 4, dt);
        } else {
          const w = s.route[s.i];
          if (Math.hypot(w.x - s.x, w.y - s.y) < 3) {
            s.i = (s.i + 1) % s.route.length;
            const n = s.route[s.i];
            s.baseDir = Math.atan2(n.y - w.y, n.x - w.x);
            s.wait = 1;
          } else {
            this._moveTo(s, w.x, w.y, pSpeed, dt);
            this._turn(s, Math.atan2(w.y - s.y, w.x - s.x), 5, dt);
          }
        }
      }
      // contact
      if (p.invuln <= 0 && Math.hypot(p.x - s.x, p.y - s.y) < 27) this._hit(s);
    }
    // danger meter for HUD/audio
    let dg = 0;
    for (const s of this.drones) {
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      dg = Math.max(dg, s.mode === 'chase' ? 1 : s.alert * 0.9, d < 240 ? (1 - d / 240) * 0.45 : 0);
    }
    this.danger = dg;
  }

  _hit(s) {
    const p = this.player, D = this.diff;
    const a = Math.atan2(p.y - s.y, p.x - s.x);
    p.invuln = 1.6;
    // knockback (slide so we never end up inside a wall)
    for (let i = 0; i < 6; i++) this.col.slide(p, Math.cos(a) * 9, Math.sin(a) * 9, PLAYER_R);
    p.vx = Math.cos(a) * 200; p.vy = Math.sin(a) * 200;
    this.flash = 1; this.shake = 12;
    this.setPlayerMood('surprised', 1.4);
    this.setBoltMood('worried', 2);
    audio.sfx('zap'); audio.sfx('hit');
    for (let i = 0; i < 26; i++) { const b = Math.random() * TAU, v = 60 + Math.random() * 160; this.emit({ x: p.x, y: p.y, vx: Math.cos(b) * v, vy: Math.sin(b) * v, max: 0.55, size: 2.4, rgb: '255,90,120', glow: true }); }
    // the drone backs off and resets its alert
    s.mode = 'return'; s.alert = 0; s.q = 1.2;
    this.hooks.onHit?.(D.hitDamage);
  }

  /** interactables in range, nearest first */
  _updateNear() {
    const p = this.player;
    const cands = [];
    for (const [key, st] of Object.entries(this.stationState)) {
      const s = STATIONS[key]; if (!s) continue;
      cands.push({ type: 'station', key, x: s.x, y: s.y, state: st, r: 72 });
    }
    for (const c of this.collectibles) cands.push({ type: 'collect', item: c, x: c.x, y: c.y, r: 60 });
    cands.push({ type: 'bolt', x: this.bolt.x, y: this.bolt.y, r: 50 });
    if (this.level >= 6) cands.push({ type: 'window', x: 1150, y: 120, r: 110 });
    if (this.level >= 2) cands.push({ type: 'archive', x: ARCHIVE_TERMINAL.x, y: ARCHIVE_TERMINAL.y, r: 62 });
    for (const k of this.keepsakes) if (k.revealed && !k.found) cands.push({ type: 'keepsake', item: k, x: k.x, y: k.y, r: 52 });
    let best = null, bd = Infinity;
    for (const c of cands) {
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < c.r && d < bd && !(c.type === 'station' && c.state === 'hidden')) { best = c; bd = d; }
    }
    // prefer a useful target over Bolt when both are in range
    if (best?.type === 'bolt') {
      const other = cands.filter((c) => c.type !== 'bolt' && !(c.type === 'station' && c.state === 'hidden')).find((c) => Math.hypot(c.x - p.x, c.y - p.y) < c.r);
      if (other) best = other;
    }
    this.near = this.frozen ? null : best;
  }

  _ambient(dt) {
    for (const s of SPARK_SPOTS) {
      if (this.level >= s.untilLevel) continue;
      if (Math.random() < dt * 0.8) for (let i = 0; i < 9; i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 120; this.emit({ x: s.x, y: s.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, max: 0.3 + Math.random() * 0.3, size: 1.5, rgb: '255,210,120', glow: true }); }
    }
    // dust motes near the player
    if (Math.random() < dt * 6) {
      const p = this.player;
      this.emit({ x: p.x + (Math.random() - 0.5) * 500, y: p.y + (Math.random() - 0.5) * 400, vx: (Math.random() - 0.5) * 6, vy: -4 - Math.random() * 6, max: 3 + Math.random() * 2, size: 1.2, rgb: '200,220,255', glow: true, dim: 0.25 });
    }
    // memory core pulse particles once unsealed
    if (this.level >= 7 && Math.random() < dt * 10) {
      const a = Math.random() * TAU;
      this.emit({ x: 1150 + Math.cos(a) * 160, y: 1440 + Math.sin(a) * 160, vx: -Math.cos(a) * 70, vy: -Math.sin(a) * 70, max: 2.1, size: 1.6, rgb: '255,111,181', glow: true });
    }
  }

  emit(o) { if (this.parts.length < 600) this.parts.push({ life: 0, ...o }); }
  burst(x, y, rgb, n = 30, speed = 150, heartShapes = false) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * TAU, v = speed * (0.3 + Math.random());
      this.emit({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, max: 0.8 + Math.random() * 0.6, size: heartShapes ? 0.9 + Math.random() * 0.7 : 2.2, rgb, glow: !heartShapes, heart: heartShapes });
    }
  }

  _updateParticles(dt) {
    const P = this.parts;
    for (let i = P.length - 1; i >= 0; i--) {
      const q = P[i];
      q.life += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.965; q.vy *= 0.965;
      if (q.heart) q.vy -= 12 * dt;
      if (q.life > q.max) P.splice(i, 1);
    }
  }

  // ------------------------------------------------------------------ render
  render(dt) {
    const c = this.ctx, p = this.player, W = this.W, H = this.H, S = this.scale, t = this.t;
    const cam = this.cam;
    const focus = this.camFocus || p, ck = this.camFocus ? 1.6 : 6;
    cam.x += (focus.x - W / 2 / S - cam.x) * Math.min(1, dt * ck);
    cam.y += (focus.y - H / 2 / S - cam.y) * Math.min(1, dt * ck);
    const shakeOn = this.hooks.shakeEnabled?.() !== false && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sx = shakeOn ? (Math.random() - 0.5) * this.shake : 0, sy = shakeOn ? (Math.random() - 0.5) * this.shake : 0;

    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // deep space
    const bg = c.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#04060f'); bg.addColorStop(1, '#0b0718');
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const neb = c.createRadialGradient(W * 0.82, H * 0.18, 10, W * 0.82, H * 0.18, Math.max(W, H) * 0.65);
    neb.addColorStop(0, 'rgba(58,123,255,.16)'); neb.addColorStop(1, 'rgba(58,123,255,0)');
    c.fillStyle = neb; c.fillRect(0, 0, W, H);
    for (const s of this.stars) {
      const x = ((s.x - cam.x * s.z) % W + W) % W, y = ((s.y - cam.y * s.z) % H + H) % H;
      c.globalAlpha = 0.35 + Math.sin(t * 2 + s.tw) * 0.3;
      c.fillStyle = s.c; c.fillRect(x, y, s.s, s.s);
    }
    c.globalAlpha = 1;
    if (this.party) { this.fw.update(dt, { x: 0, y: 0, w: W, h: H * 0.75 }, 0.6); this.fw.draw(c); }

    // ---- world
    c.save();
    c.translate(sx, sy); c.scale(S, S); c.translate(-cam.x, -cam.y);
    c.drawImage(this.map.canvas, 0, 0, this.map.w, this.map.h);
    this._drawDoors(c);
    this._drawStations(c, t);
    this._drawCollectibles(c, t);
    this._drawExtras(c, t);
    this._drawCore(c, t);
    const actors = [];
    const blink = p.invuln > 0 && Math.floor(t * 12) % 2 === 0;
    const cel = p.celebrateT > 0;
    const b = this.bolt, P = this.reactor.pose(Math.abs(b.x - p.x), Math.sign(b.x - p.x) || 1);
    actors.push({ y: p.y, f: () => { c.globalAlpha = blink ? 0.35 : 1; posed(c, p.x, p.y - (cel ? Math.abs(Math.sin(t * 9)) * 10 : 0), 1, P.luna, LUNA_PIVOT, () => drawLuna(c, 0, 0, { t, hat: this.party, face: p.face, mood: P.luna.mood || p.mood, color: this.hooks.accent?.(), tilt: P.luna.tilt ?? (cel ? Math.sin(t * 10) * 0.8 : 0) })); c.globalAlpha = 1; if (P.luna.mood === 'dizzy') dizzyStars(c, p.x + (P.luna.dx || 0), p.y - 26, 0.5, t); } });
    actors.push({ y: b.y + 4, f: () => { posed(c, b.x, b.y, 1, P.bolt, BOLT_PIVOT, () => drawBolt(c, 0, 0, { t, hat: this.party, face: b.face, mood: P.bolt.mood || b.mood, moving: b.moving, point: b.moving || this.reactor.active ? null : b.point })); if (P.bolt.mood === 'dizzy') dizzyStars(c, b.x + (P.bolt.dx || 0) + (P.bolt.rot || 0) * 30, b.y - 44 + Math.abs(P.bolt.rot || 0) * 20, 0.5, t); } });
    for (const s of this.drones) actors.push({ y: s.y + 10, f: () => drawDrone(c, s.x, s.y, { t, dir: s.dir, mode: s.mode === 'chase' ? 'chase' : s.alert > 0.05 ? 'alert' : 'patrol', spin: s.spin }) });
    actors.sort((a, b) => a.y - b.y).forEach((a) => a.f());
    for (const q of this.parts) if (q.heart) { c.globalAlpha = 1 - q.life / q.max; heart(c, q.x, q.y, q.size * 2, `rgb(${q.rgb})`); c.globalAlpha = 1; }
    c.restore();

    this._drawLighting(c, sx, sy);

    // ---- additive glow pass
    c.save();
    c.translate(sx, sy); c.scale(S, S); c.translate(-cam.x, -cam.y);
    c.globalCompositeOperation = 'lighter';
    this._drawGlows(c, t);
    c.globalCompositeOperation = 'source-over';
    this._drawLabels(c, t);
    c.restore();

    // ---- screen overlays
    const vg = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
    c.fillStyle = vg; c.fillRect(0, 0, W, H);
    if (this.danger > 0.05 && !this.frozen) {
      const a = this.danger * (0.28 + Math.sin(t * 10) * 0.1);
      const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
      g.addColorStop(0, 'rgba(255,0,40,0)'); g.addColorStop(1, `rgba(255,0,40,${a})`);
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    if (this.flash > 0) { c.fillStyle = `rgba(255,30,60,${this.flash * 0.5})`; c.fillRect(0, 0, W, H); }
    if (this.party) { this.confetti.update(dt, W, H, 7); this.confetti.draw(c); }
    if (!this.frozen) this._drawArrows(c);
  }

  _drawDoors(c) {
    for (const d of DOORS) {
      const o = this.doorOpen[d.id], unlocked = this.level >= d.unlock;
      c.save();
      // frame posts
      c.fillStyle = '#5d6485';
      if (d.horiz) { c.fillRect(d.x - 4, d.y - 6, d.w + 8, 6); c.fillRect(d.x - 4, d.y + d.h, d.w + 8, 6); }
      else { c.fillRect(d.x - 6, d.y - 4, 6, d.h + 8); c.fillRect(d.x + d.w, d.y - 4, 6, d.h + 8); }
      // sliding halves
      const col = unlocked ? '#3a4466' : '#4a2f3a';
      c.fillStyle = col; c.strokeStyle = '#0a0b15'; c.lineWidth = 1.5;
      if (d.horiz) {
        const half = d.h / 2, gap = half * o;
        c.fillRect(d.x, d.y - gap, d.w, half); c.strokeRect(d.x, d.y - gap, d.w, half);
        c.fillRect(d.x, d.y + half + gap, d.w, half); c.strokeRect(d.x, d.y + half + gap, d.w, half);
        c.fillStyle = unlocked ? '#36e2ff' : '#ff4d6a';
        c.fillRect(d.x + d.w / 2 - 1, d.y + half - gap - 8, 2, 6); c.fillRect(d.x + d.w / 2 - 1, d.y + half + gap + 2, 2, 6);
      } else {
        const half = d.w / 2, gap = half * o;
        c.fillRect(d.x - gap, d.y, half, d.h); c.strokeRect(d.x - gap, d.y, half, d.h);
        c.fillRect(d.x + half + gap, d.y, half, d.h); c.strokeRect(d.x + half + gap, d.y, half, d.h);
        c.fillStyle = unlocked ? '#36e2ff' : '#ff4d6a';
        c.fillRect(d.x + half - gap - 8, d.y + d.h / 2 - 1, 6, 2); c.fillRect(d.x + half + gap + 2, d.y + d.h / 2 - 1, 6, 2);
      }
      if (!unlocked) {
        c.fillStyle = '#ff4d6a'; c.font = '700 9px Orbitron, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('🔒', d.cx, d.cy);
      }
      c.restore();
    }
  }

  _drawStations(c, t) {
    for (const [key, st] of Object.entries(this.stationState)) {
      if (st === 'hidden') continue;
      const s = STATIONS[key]; if (!s) continue;
      const active = st === 'active', done = st === 'done';
      c.save(); c.translate(s.x, s.y);
      c.fillStyle = 'rgba(0,0,0,.42)'; rr(c, -27, -15, 60, 40, 6); c.fill();
      const g = c.createLinearGradient(0, -20, 0, 20);
      g.addColorStop(0, '#6b7394'); g.addColorStop(1, '#2b3049');
      c.fillStyle = g; rr(c, -30, -20, 60, 40, 6); c.fill();
      c.strokeStyle = '#0a0b15'; c.lineWidth = 2; c.stroke();
      c.fillStyle = done ? '#0e3a28' : active ? '#0a1a2e' : '#14161f'; rr(c, -22, -14, 44, 22, 3); c.fill();
      if (active || done) {
        c.fillStyle = done ? 'rgba(70,240,160,.25)' : 'rgba(54,226,255,.18)';
        for (let y = -13; y < 8; y += 3) c.fillRect(-21, y, 42, 1);
        c.fillStyle = done ? '#46f0a0' : '#ffd24a';
        c.font = '800 14px Orbitron, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(done ? '✓' : '!', 0, -3);
        if (active) {
          c.strokeStyle = `rgba(255,210,74,${0.55 + Math.sin(t * 5) * 0.4})`; c.lineWidth = 2.5;
          rr(c, -34, -24, 68, 48, 9); c.stroke();
        }
      } else {
        c.fillStyle = '#3a3f55'; c.font = '600 7px Orbitron, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('OFFLINE', 0, -3);
      }
      c.restore();
    }
  }

  _drawCollectibles(c, t) {
    for (const it of this.collectibles) {
      c.save(); c.translate(it.x, it.y);
      if (it.kind === 'clue') {
        c.fillStyle = 'rgba(0,0,0,.4)'; rr(c, -12, -8, 28, 22, 3); c.fill();
        c.fillStyle = '#3b4562'; rr(c, -14, -11, 28, 22, 3); c.fill(); c.strokeStyle = '#0a0b15'; c.lineWidth = 1.5; c.stroke();
        c.fillStyle = it.read ? '#103224' : '#081c2a'; c.fillRect(-10, -8, 20, 13);
        c.fillStyle = it.read ? '#46f0a0' : `rgba(54,226,255,${0.6 + Math.sin(t * 6 + it.x) * 0.4})`;
        c.font = '700 9px Share Tech Mono, monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(it.read ? '✓' : it.label || '?', 0, -1.5);
      } else {
        // evidence: a glinting marker on the floor
        const s = 1 + Math.sin(t * 4 + it.x) * 0.12;
        c.rotate(t * 0.8);
        c.strokeStyle = it.read ? 'rgba(70,240,160,.7)' : 'rgba(255,154,46,.9)'; c.lineWidth = 2;
        c.beginPath(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; c.moveTo(Math.cos(a) * 6 * s, Math.sin(a) * 6 * s); c.lineTo(Math.cos(a) * 12 * s, Math.sin(a) * 12 * s); } c.stroke();
        c.rotate(-t * 0.8);
        c.fillStyle = it.read ? '#46f0a0' : '#ff9a2e'; c.beginPath(); c.arc(0, 0, 4, 0, TAU); c.fill();
      }
      c.restore();
    }
  }

  _drawExtras(c, t) {
    if (this.level >= 2) {
      const a = ARCHIVE_TERMINAL;
      c.save(); c.translate(a.x, a.y);
      c.fillStyle = 'rgba(0,0,0,.4)'; rr(c, -15, -8, 34, 26, 4); c.fill();
      c.fillStyle = '#3a2b4a'; rr(c, -17, -12, 34, 26, 4); c.fill(); c.strokeStyle = '#0a0b15'; c.lineWidth = 1.5; c.stroke();
      c.fillStyle = '#1a0a1e'; c.fillRect(-13, -9, 26, 15);
      heart(c, 0, -2, 0.9 + Math.sin(t * 3) * 0.08, '#ff6fb5');
      c.restore();
    }
    for (const k of this.keepsakes) {
      if (!k.revealed || k.found) continue;
      c.save(); c.translate(k.x, k.y); c.rotate(t * 1.5);
      const s = 1 + Math.sin(t * 6) * 0.2;
      c.fillStyle = '#ffd24a';
      c.beginPath();
      for (let i = 0; i < 8; i++) { const r = i % 2 ? 3 * s : 9 * s, a = (i / 8) * TAU; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      c.closePath(); c.fill();
      c.restore();
    }
  }

  _drawCore(c, t) {
    // the Memory Core heart (brighter as the story progresses)
    const lv = this.level, beat = (Math.sin(t * (lv >= 8 ? 3 : 1.6)) + 1) / 2;
    const alive = lv >= 8 ? 1 : lv >= 7 ? 0.55 : 0.18 + lv * 0.03;
    c.save(); c.translate(1150, 1440);
    c.globalAlpha = 0.5 + alive * 0.5;
    heart(c, 0, 4, 5.2 + beat * 0.5 * alive, lv >= 8 ? '#ff6fb5' : `rgba(255,111,181,${0.35 + alive * 0.65})`);
    c.globalAlpha = 1; c.restore();
  }

  _drawLighting(c, sx, sy) {
    const L = this.light, k = 0.5, S = this.scale, cam = this.cam, lc = this.lctx;
    const toS = (x, y) => [((x - cam.x) * S + sx) * k, ((y - cam.y) * S + sy) * k];
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.globalCompositeOperation = 'source-over';
    lc.clearRect(0, 0, this.lm.width, this.lm.height);
    lc.fillStyle = `rgba(2,3,12,${L.dark})`; lc.fillRect(0, 0, this.lm.width, this.lm.height);
    lc.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => {
      const [X, Y] = toS(x, y), R = r * S * k;
      if (X < -R || Y < -R || X > this.lm.width + R || Y > this.lm.height + R) return;
      const g = lc.createRadialGradient(X, Y, 0, X, Y, R);
      g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.5, `rgba(0,0,0,${a * 0.7})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g; lc.beginPath(); lc.arc(X, Y, R, 0, TAU); lc.fill();
    };
    const p = this.player, D = this.diff || { vision: 300, coneRange: 160 };
    hole(p.x, p.y, D.vision, 1);
    const pulse = L.pulse ? 0.6 + Math.sin(this.t * 3) * 0.4 : 1;
    ROOMS.forEach((r, i) => hole(r.x + r.w / 2, r.y + r.h / 2, Math.max(r.w, r.h) * 0.62, L.lamp * pulse * this.roomLamp[i]));
    const hallK = this.roomLamp.reduce((a, b) => a + b, 0) / this.roomLamp.length;
    for (const h of HALLS) if (h.w > 200 || h.h > 200) hole(h.x + h.w / 2, h.y + h.h / 2, 130, L.lamp * 0.7 * hallK);
    if (this.level >= 2) hole(ARCHIVE_TERMINAL.x, ARCHIVE_TERMINAL.y, 70, 0.55);
    for (const k of this.keepsakes) if (k.revealed && !k.found) hole(k.x, k.y, 55, 0.6);
    for (const [key, st] of Object.entries(this.stationState)) { const s = STATIONS[key]; if (s && st !== 'hidden') hole(s.x, s.y, 86, st === 'active' ? 0.75 : 0.35); }
    for (const it of this.collectibles) if (!it.read) hole(it.x, it.y, 60, 0.6);
    if (this.level >= 7) hole(1150, 1440, 200, 0.8);
    for (const s of this.drones) {
      const [X, Y] = toS(s.x, s.y), R = D.coneRange * S * k;
      const g = lc.createRadialGradient(X, Y, 0, X, Y, R);
      g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      lc.fillStyle = g; lc.beginPath(); lc.moveTo(X, Y); lc.arc(X, Y, R, s.dir - 0.6, s.dir + 0.6); lc.closePath(); lc.fill();
    }
    c.drawImage(this.lm, 0, 0, this.W, this.H);
  }

  _glow(c, x, y, r, rgb, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }

  _drawGlows(c, t) {
    const L = this.light, p = this.player;
    const pulse = L.pulse ? 0.5 + Math.sin(t * 3) * 0.5 : 1;
    ROOMS.forEach((r, i) => this._glow(c, r.x + r.w / 2, r.y + r.h / 2, Math.max(r.w, r.h) * 0.5, L.tint || r.lamp, 0.06 * pulse * (0.5 + L.lamp) * this.roomLamp[i]));
    if (this.level >= 2) this._glow(c, ARCHIVE_TERMINAL.x, ARCHIVE_TERMINAL.y, 40, '255,111,181', 0.3 + Math.sin(t * 3) * 0.1);
    for (const k of this.keepsakes) if (k.revealed && !k.found) this._glow(c, k.x, k.y, 30, '255,210,74', 0.5);
    for (const [key, st] of Object.entries(this.stationState)) {
      const s = STATIONS[key]; if (!s || st === 'hidden' || st === 'offline') continue;
      this._glow(c, s.x, s.y, 64, st === 'done' ? '70,240,160' : '255,210,74', 0.2 + Math.sin(t * 5) * 0.06);
    }
    for (const it of this.collectibles) if (!it.read) this._glow(c, it.x, it.y, 34, it.kind === 'clue' ? '54,226,255' : '255,154,46', 0.32 + Math.sin(t * 6 + it.x) * 0.12);
    for (const b of this.map.blinkers) if (Math.sin(t * b.rate + b.ph) > 0) { c.fillStyle = `rgba(${b.rgb},1)`; c.fillRect(b.x - b.size / 2, b.y - b.size / 2, b.size, b.size); this._glow(c, b.x, b.y, b.size * 4, b.rgb, 0.45); }
    if (this.level >= 7 || this.level === 0) {
      const lvl = this.level >= 8 ? 1 : this.level >= 7 ? 0.6 : 0.2;
      this._glow(c, 1150, 1440, 150, '255,111,181', (0.25 + Math.sin(t * 2) * 0.08) * lvl);
    }
    // drone searchlights
    const D = this.diff || { coneRange: 160 };
    for (const s of this.drones) {
      const rgb = s.mode === 'chase' ? '255,35,64' : s.alert > 0.05 ? '255,159,26' : '255,230,150';
      c.save();
      c.beginPath(); for (const w of WALK) c.rect(w.x, w.y, w.w, w.h); c.clip();
      const g = c.createRadialGradient(s.x, s.y, 0, s.x, s.y, D.coneRange);
      g.addColorStop(0, `rgba(${rgb},.3)`); g.addColorStop(1, `rgba(${rgb},0)`);
      c.fillStyle = g; c.beginPath(); c.moveTo(s.x, s.y); c.arc(s.x, s.y, D.coneRange, s.dir - 0.6, s.dir + 0.6); c.closePath(); c.fill();
      c.restore();
      this._glow(c, s.x + Math.cos(s.dir) * 5, s.y - 6 + Math.sin(s.dir) * 5, 18, rgb, 0.6);
    }
    lunaThruster(c, p.x, p.y, { t, moving: p.moving });
    this._glow(c, this.bolt.x + 12 * this.bolt.face, this.bolt.y - 47, 10, '255,210,80', 0.45);
    for (const q of this.parts) if (q.glow) { const a = (1 - q.life / q.max) * (q.dim || 0.9); this._glow(c, q.x, q.y, q.size * 3, q.rgb, a); }
  }

  _drawLabels(c, t) {
    // drone alert icons
    for (const s of this.drones) {
      let icon = null;
      if (s.mode === 'chase') icon = ['!', '#ff2340'];
      else if (s.alert > 0.05) icon = ['!', '#ff9f1a'];
      else if (s.q > 0) icon = ['?', '#ffd23f'];
      if (!icon) continue;
      c.font = '900 20px Orbitron, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
      c.lineWidth = 4; c.strokeStyle = '#0b0c14'; c.strokeText(icon[0], s.x, s.y - 30);
      c.fillStyle = icon[1]; c.fillText(icon[0], s.x, s.y - 30);
      if (s.mode !== 'chase' && s.alert > 0.05) {
        c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(s.x - 14, s.y - 26, 28, 4);
        c.fillStyle = '#ff9f1a'; c.fillRect(s.x - 14, s.y - 26, 28 * Math.min(1, s.alert), 4);
      }
    }
    // interaction prompt geometry (computed first so the speech bubble can avoid it)
    const n = this.near;
    const label = n ? this.hooks.promptFor?.(n) : null;
    let prompt = null;
    if (label) {
      c.font = '700 12px Rajdhani, sans-serif';
      const pw = c.measureText(label).width + 40;
      prompt = { x: n.x - pw / 2, y: n.y - (n.type === 'bolt' ? 92 : 56), w: pw, h: 22 };
    }
    // speech bubbles (Bolt, then Luna — each dodges the prompt and the other bubble)
    const avoid = prompt ? [prompt] : [];
    for (const [who, o, tip] of [['bolt', this.bolt, this.bolt.y - 56], ['luna', this.player, this.player.y - 46]]) {
      if (!o.say) continue;
      const a = Math.min(1, o.say.t * 3, (o.say.max - o.say.t) * 6);
      avoid.push(drawBubble(c, { x: o.x, tipY: tip, text: o.say.text, alpha: a, who, avoid }));
    }
    // interaction prompt
    if (prompt) {
      const keyTxt = matchMedia('(pointer: coarse)').matches ? 'USE' : 'E';
      const text = label;
      const { x, y, w } = prompt;
      c.font = '700 12px Rajdhani, sans-serif';
      c.fillStyle = 'rgba(6,12,22,.9)'; rr(c, x, y, w, 22, 4); c.fill();
      c.strokeStyle = 'rgba(54,226,255,.7)'; c.lineWidth = 1.2; c.stroke();
      c.fillStyle = '#36e2ff'; rr(c, x + 4, y + 4, 22, 14, 3); c.fill();
      c.fillStyle = '#04121c'; c.font = '800 9px Orbitron, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(keyTxt, x + 15, y + 11.5);
      c.fillStyle = '#eaf6ff'; c.font = '700 12px Rajdhani, sans-serif'; c.textAlign = 'left';
      c.fillText(text, x + 31, y + 11.5);
    }
  }

  /** edge-of-screen arrows towards the current objectives */
  _drawArrows(c) {
    const targets = this.hooks.objectiveTargets?.() || [];
    const W = this.W, H = this.H, S = this.scale, cam = this.cam, p = this.player;
    const psx = (p.x - cam.x) * S, psy = (p.y - cam.y) * S, m = 40;
    for (const tg of targets) {
      const sx = (tg.x - cam.x) * S, sy = (tg.y - cam.y) * S;
      if (sx > m && sx < W - m && sy > m + 60 && sy < H - m - 60) continue;
      const ang = Math.atan2(sy - psy, sx - psx);
      const kk = Math.min((W / 2 - m) / Math.abs(Math.cos(ang) || 1e-6), (H / 2 - m - 40) / Math.abs(Math.sin(ang) || 1e-6));
      const ax = W / 2 + Math.cos(ang) * kk, ay = H / 2 + Math.sin(ang) * kk;
      c.save(); c.translate(ax, ay); c.rotate(ang);
      c.fillStyle = tg.color || '#ffd24a'; c.strokeStyle = '#04060d'; c.lineWidth = 2;
      c.beginPath(); c.moveTo(14, 0); c.lineTo(-8, -10); c.lineTo(-3, 0); c.lineTo(-8, 10); c.closePath(); c.fill(); c.stroke();
      c.restore();
    }
  }

  // ------------------------------------------------------------------ maps
  drawMap(c, w, h, { full = false } = {}) {
    const pad = full ? 30 : 6;
    const sc = Math.min((w - pad * 2) / WORLD.w, (h - pad * 2) / WORLD.h);
    const ox = (w - WORLD.w * sc) / 2, oy = (h - WORLD.h * sc) / 2;
    const X = (x) => ox + x * sc, Y = (y) => oy + y * sc;
    c.clearRect(0, 0, w, h);
    for (const hl of HALLS) {
      const open = this.level >= hl.unlock;
      c.fillStyle = open ? 'rgba(120,140,190,.45)' : 'rgba(120,60,80,.35)';
      c.fillRect(X(hl.x), Y(hl.y), hl.w * sc, hl.h * sc);
    }
    for (const r of ROOMS) {
      const here = this.currentRoom === r;
      c.fillStyle = here ? 'rgba(54,226,255,.32)' : 'rgba(140,155,205,.22)';
      c.fillRect(X(r.x), Y(r.y), r.w * sc, r.h * sc);
      c.strokeStyle = here ? 'rgba(54,226,255,.9)' : 'rgba(140,155,205,.5)'; c.lineWidth = 1;
      c.strokeRect(X(r.x) + 0.5, Y(r.y) + 0.5, r.w * sc - 1, r.h * sc - 1);
      if (full) {
        c.fillStyle = here ? '#36e2ff' : '#8fb0c8'; c.font = `700 ${Math.max(10, 13 * sc / 0.35)}px Rajdhani, sans-serif`;
        c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(r.name.toUpperCase(), X(r.x + r.w / 2), Y(r.y + r.h / 2));
      }
    }
    for (const d of DOORS) if (this.level < d.unlock) { c.fillStyle = '#ff4d6a'; c.fillRect(X(d.cx) - 2, Y(d.cy) - 2, 4, 4); }
    for (const [key, st] of Object.entries(this.stationState)) {
      const s = STATIONS[key]; if (!s || st === 'hidden' || st === 'offline') continue;
      c.fillStyle = st === 'done' ? '#46f0a0' : '#ffd24a';
      c.beginPath(); c.arc(X(s.x), Y(s.y), full ? 5 : 3, 0, TAU); c.fill();
    }
    for (const it of this.collectibles) if (!it.read) { c.fillStyle = it.kind === 'clue' ? '#36e2ff' : '#ff9a2e'; c.fillRect(X(it.x) - (full ? 3 : 1.5), Y(it.y) - (full ? 3 : 1.5), full ? 6 : 3, full ? 6 : 3); }
    const ex = this.hooks.extraMapMarkers?.() || [];
    for (const m of ex) heart(c, X(m.x), Y(m.y), full ? 1.4 : 0.8, '#ff6fb5');
    const p = this.player;
    if (Math.sin(this.t * 8) > -0.4) {
      c.fillStyle = '#fff'; c.beginPath(); c.arc(X(p.x), Y(p.y), full ? 6 : 3.6, 0, TAU); c.fill();
      c.fillStyle = this.hooks.accent?.() || '#ff6fb5'; c.beginPath(); c.arc(X(p.x), Y(p.y), full ? 4 : 2.3, 0, TAU); c.fill();
    }
    if (full) {
      c.fillStyle = '#ffc06b'; c.beginPath(); c.arc(X(this.bolt.x), Y(this.bolt.y), 3.5, 0, TAU); c.fill();
    }
  }
}


