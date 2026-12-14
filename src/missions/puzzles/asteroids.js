// LEVEL 4 — Asteroid Field. Real-time arcade flight outside the ship.
// Generation / fairness proofs live in ./asteroids.logic.js (pure, unit-tested).
//
// Energy design: Luna has a per-run HULL meter (pips, drawn in-canvas). A hit costs
// 1 hull pip and only a small slice of the shared ENERGY (ctx.damage(P.hitDamage)).
// When the hull is breached the run rewinds to the last checkpoint gate (or the
// start), hull refills, stardust since that gate is lost, and a larger energy
// penalty is charged (P.wipeDamage) + ctx.mistake(). So the mission only fails
// if the player keeps crashing until the shared energy runs dry.
import './asteroids.css';
import { drawLuna, lunaThruster } from '../../entities/sprites.js';
import * as L from './asteroids.logic.js';

export const id = 'asteroids';
export const PARAMS = L.PARAMS;

const TAU = Math.PI * 2;
const HUD = 44;
const STICK_R = 56;
const NAMES = { wall: 'ROCK WALL', sine: 'ASTEROID STREAM', ring: 'DEBRIS RING', shower: 'METEOR SHOWER', field: 'DRIFT FIELD', mines: 'HOMING MINES' };

// irregular unit-radius rock outlines + craters, built once
const SHAPES = [];
const CRATERS = [];
(function buildShapes() {
  if (typeof Path2D === 'undefined') return;
  let seed = 1234567;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let s = 0; s < 12; s++) {
    const p = new Path2D();
    const n = 9 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, r = 0.8 + rnd() * 0.3;
      if (i === 0) p.moveTo(Math.cos(a) * r, Math.sin(a) * r); else p.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    p.closePath();
    SHAPES.push(p);
    const c = new Path2D();
    for (let k = 0; k < 3; k++) {
      const a = rnd() * TAU, d = rnd() * 0.5, cr = 0.1 + rnd() * 0.16;
      c.moveTo(Math.cos(a) * d + cr, Math.sin(a) * d);
      c.arc(Math.cos(a) * d, Math.sin(a) * d, cr, 0, TAU);
    }
    CRATERS.push(c);
  }
})();

export function mount(root, ctx) {
  const P = L.getParams(ctx.difficulty, ctx.variant);
  const run = L.generateRun(P, ctx.rng.fork(11));
  const kin = run.kin;
  const fxr = ctx.rng.fork(23);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const core = P.theme === 'core';
  ctx.setSize('full');

  root.innerHTML = `<div class="pz-asteroids${core ? ' core' : ''}">
    <canvas class="ast-cv" role="img" aria-label="Flight view: steer Luna through the asteroid field"></canvas>
  </div>`;
  const wrap = root.querySelector('.pz-asteroids');
  const cv = wrap.querySelector('canvas');
  const c = cv.getContext('2d');

  // ---------- state ----------
  let t = 0, anim = 0;
  let phase = 'intro', phaseLeft = 2.4;
  const pl = { off: L.P0, y: 50, vy: 0, vo: 0 };
  let hull = P.hull, invuln = 0, shake = 0, flash = 0, flashCol = '255,77,106';
  let collected = new Set(), snapshot = new Set();
  let cpIndex = -1, respawns = 0, hits = 0;
  let mines = [];
  const minesDone = new Set();
  const announced = new Set();
  let banner = null; // { text, life }
  let toast = null;  // { text, life, color }
  const parts = [];
  let paused = false, raf = 0, last = performance.now(), mood = 'normal', moodT = 0;
  let finishTimer = 0, lastStatus = '';
  const keys = new Set();
  const stick = { on: false, id: -1, ax: 0, ay: 0, x: 0, y: 0 };

  // ---------- layout ----------
  let W = 0, H = 0, dpr = 1, portrait = false, s = 1, ox = 0, oy = 0, viewLen = 200, alongLen = 1, crossLen = 1;
  let neb = null;
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    const n = [90, 55, 28][layer];
    for (let i = 0; i < n; i++) stars.push({ u: fxr.next(), v: fxr.next(), z: [0.05, 0.14, 0.32][layer], size: [0.8, 1.2, 1.8][layer] * fxr.range(0.7, 1.3), tw: fxr.range(0, TAU), layer });
  }

  function layout() {
    const r = wrap.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    W = r.width; H = r.height;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    portrait = W < H * 0.9;
    if (!portrait) { s = (H - HUD - 12) / L.CROSS; oy = HUD + 6; ox = 0; viewLen = W / s; alongLen = W; crossLen = H; }
    else { s = (W - 12) / L.CROSS; ox = 6; oy = 0; viewLen = (H - HUD) / s; alongLen = H; crossLen = W; }
    buildNebula();
  }

  function buildNebula() {
    const nr = ctx.rng.fork(99);
    const tw = Math.ceil(alongLen * 1.6), th = Math.ceil(crossLen);
    neb = document.createElement('canvas');
    neb.width = Math.max(1, Math.round(tw * Math.min(dpr, 1))); neb.height = Math.max(1, Math.round(th * Math.min(dpr, 1)));
    const n = neb.getContext('2d');
    n.scale(neb.width / tw, neb.height / th);
    const cols = core ? ['255,111,181', '54,226,255', '150,80,255'] : ['90,60,200', '40,120,220', '255,111,181', '30,180,200'];
    for (let i = 0; i < 9; i++) {
      const x = nr.range(0, tw), y = nr.range(0, th), rad = nr.range(0.25, 0.6) * th;
      const col = nr.pick(cols), a = nr.range(0.05, core ? 0.16 : 0.11);
      for (const dx of [-tw, 0, tw]) { // seamless wrap
        const g = n.createRadialGradient(x + dx, y, 0, x + dx, y, rad);
        g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
        n.fillStyle = g; n.fillRect(0, 0, tw, th);
      }
    }
    neb._tw = tw; neb._th = th;
  }

  const ro = new ResizeObserver(() => layout());
  ro.observe(wrap);
  layout();

  // ---------- helpers ----------
  const camX = () => kin.X(t);
  const toScreen = (wx, wy) => (portrait ? [ox + wy * s, H - (wx - camX()) * s] : [(wx - camX()) * s, oy + wy * s]);
  function worldMatrix(shx = 0, shy = 0) {
    const cx = camX();
    if (!portrait) c.setTransform(dpr * s, 0, 0, dpr * s, dpr * (-cx * s + shx), dpr * (oy + shy));
    else c.setTransform(0, -dpr * s, dpr * s, 0, dpr * (ox + shx), dpr * (H + cx * s + shy));
  }
  const screenMatrix = () => c.setTransform(dpr, 0, 0, dpr, 0, 0);
  // draw in "along × cross" pixel space (along = scroll direction)
  function alongMatrix() {
    if (!portrait) c.setTransform(dpr, 0, 0, dpr, 0, 0);
    else c.setTransform(0, -dpr, dpr, 0, 0, dpr * H);
  }

  function emit(x, y, n, o) {
    for (let i = 0; i < n && parts.length < 600; i++) {
      const a = fxr.range(0, TAU), sp = fxr.range(o.v0 || 5, o.v1 || 40);
      parts.push({
        x, y, vx: (o.vx || 0) + Math.cos(a) * sp, vy: (o.vy || 0) + Math.sin(a) * sp,
        life: fxr.range(o.l0 || 0.3, o.l1 || 0.8), max: 1, size: fxr.range(o.s0 || 0.4, o.s1 || 1.2), col: o.col || '255,180,90', drag: o.drag ?? 2,
      });
      parts[parts.length - 1].max = parts[parts.length - 1].life;
    }
  }

  const say = (text, color = '54,226,255', life = 1.8) => { toast = { text, color, life, max: life }; };

  // ---------- input ----------
  const KEYMAP = { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', ArrowUp: 'U', KeyW: 'U', ArrowDown: 'D', KeyS: 'D' };
  function onKeyDown(e) {
    if (paused || ctx.isPaused()) return;
    const k = KEYMAP[e.code];
    if (k) { keys.add(k); e.preventDefault(); }
  }
  function onKeyUp(e) { const k = KEYMAP[e.code]; if (k) keys.delete(k); }
  const onBlur = () => { keys.clear(); stick.on = false; };
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  function localPt(e) { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  function onDown(e) {
    if (paused) return;
    e.preventDefault();
    const [x, y] = localPt(e);
    Object.assign(stick, { on: true, id: e.pointerId, ax: x, ay: y, x, y });
    try { cv.setPointerCapture(e.pointerId); } catch { /* ignore */ }
  }
  function onMove(e) {
    if (!stick.on || e.pointerId !== stick.id) return;
    const [x, y] = localPt(e);
    stick.x = x; stick.y = y;
    // relative joystick: anchor follows if you drag past the rim
    const dx = x - stick.ax, dy = y - stick.ay, d = Math.hypot(dx, dy);
    if (d > STICK_R * 1.6) { stick.ax = x - (dx / d) * STICK_R * 1.6; stick.ay = y - (dy / d) * STICK_R * 1.6; }
  }
  function onUp(e) { if (e.pointerId === stick.id) stick.on = false; }
  cv.addEventListener('pointerdown', onDown);
  cv.addEventListener('pointermove', onMove);
  cv.addEventListener('pointerup', onUp);
  cv.addEventListener('pointercancel', onUp);

  function inputVec() {
    let ix = 0, iy = 0;
    if (stick.on) {
      ix = (stick.x - stick.ax) / STICK_R; iy = (stick.y - stick.ay) / STICK_R;
      const m = Math.hypot(ix, iy);
      if (m < 0.12) { ix = 0; iy = 0; } else if (m > 1) { ix /= m; iy /= m; }
    } else {
      ix = (keys.has('R') ? 1 : 0) - (keys.has('L') ? 1 : 0);
      iy = (keys.has('D') ? 1 : 0) - (keys.has('U') ? 1 : 0);
      if (ix && iy) { ix *= Math.SQRT1_2; iy *= Math.SQRT1_2; }
    }
    // screen → world axes
    return portrait ? { fwd: -iy, cross: ix } : { fwd: ix, cross: iy };
  }

  // ---------- gameplay ----------
  const P_ = { x: 0, y: 0 };
  function segsNear(x0, x1, fn) {
    for (const sg of run.segs) { if (sg.x1 < x0) continue; if (sg.x0 > x1) break; fn(sg); }
  }

  function hit(hx, hy) {
    hits++; hull--;
    invuln = 1.4; shake = Math.min(1, shake + 0.65); flash = 0.35; flashCol = '255,77,106';
    mood = 'surprised'; moodT = 0.9;
    ctx.sfx('hit');
    ctx.mistake();
    const px = camX() + pl.off;
    emit((px + hx) / 2, (pl.y + hy) / 2, 26, { vx: kin.speed(t), v0: 10, v1: 55, col: '255,170,80', s0: 0.4, s1: 1.4 });
    pl.vy += Math.sign(pl.y - hy || 1) * 55;
    const left = ctx.damage(P.hitDamage);
    if (left <= 0) { phase = 'dead'; return; }
    if (hull <= 0) wreck();
    else say(`HULL ${hull}/${P.hull}`, '255,77,106', 1.1);
  }

  function wreck() {
    phase = 'wreck'; phaseLeft = 1.5;
    respawns++;
    ctx.sfx('powerdown');
    const px = camX() + pl.off;
    emit(px, pl.y, 70, { vx: kin.speed(t) * 0.6, v0: 8, v1: 70, l0: 0.5, l1: 1.3, col: '255,111,181', s0: 0.5, s1: 1.8 });
    emit(px, pl.y, 40, { vx: kin.speed(t) * 0.6, v0: 5, v1: 40, l0: 0.4, l1: 1, col: '255,210,120' });
    shake = 1; flash = 0.6;
    say(cpIndex >= 0 ? 'HULL BREACH · REWINDING TO CHECKPOINT' : 'HULL BREACH · REWINDING TO LAUNCH', '255,77,106', 1.5);
    const left = ctx.damage(P.wipeDamage);
    if (left <= 0) phase = 'dead';
  }

  function respawn() {
    const cp = cpIndex >= 0 ? run.checkpoints[cpIndex] : { x: L.P0, t: 0, y: 50 };
    t = cp.t; pl.off = L.P0; pl.y = 50; pl.vy = 0; pl.vo = 0;
    hull = P.hull; invuln = 2.2; collected = new Set(snapshot);
    mines = []; minesDone.clear(); parts.length = 0;
    announced.clear();
    phase = 'play';
    mood = 'normal';
    ctx.sfx('powerup');
    say(`REBOOTED · HULL ${hull}/${P.hull}`, '70,240,160', 1.4);
  }

  function finish() {
    if (phase === 'done' || phase === 'dead') return;
    phase = 'done'; mood = 'love';
    const got = [...collected].filter((i) => !run.dust[i].cell).length;
    emit(camX() + pl.off, pl.y, 60, { vx: kin.speed(t), v0: 10, v1: 60, col: '255,111,181', l0: 0.6, l1: 1.4 });
    say('FIELD CLEARED', '70,240,160', 3);
    finishTimer = setTimeout(() => ctx.complete({
      bonus: {
        stardust: { label: `Collect ${run.dustNeeded} stardust (${got}/${run.dustTotal})`, achieved: got >= run.dustNeeded },
        noBreach: { label: 'No hull breaches', achieved: respawns === 0 },
      },
      message: `Asteroid field cleared — ${got} stardust collected`,
      extra: { stardust: got, hits, respawns },
    }), 900);
  }

  function update(dt) {
    anim += dt;
    if (moodT > 0 && (moodT -= dt) <= 0) mood = 'normal';
    shake = Math.max(0, shake - dt * 1.9);
    flash = Math.max(0, flash - dt);
    if (banner && (banner.life -= dt) <= 0) banner = null;
    if (toast && (toast.life -= dt) <= 0) toast = null;
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
      const f = Math.max(0, 1 - p.drag * dt);
      p.vx *= f; p.vy *= f; p.x += p.vx * dt; p.y += p.vy * dt;
    }

    if (phase === 'intro') {
      phaseLeft -= dt;
      if (phaseLeft <= 0) { phase = 'play'; ctx.sfx('whoosh'); }
    } else if (phase === 'wreck') {
      phaseLeft -= dt;
      if (phaseLeft <= 0) respawn();
      return;
    } else if (phase === 'done' || phase === 'dead') {
      t += dt * (phase === 'done' ? 1 : 0); pl.off += dt * 60;
      return;
    }
    if (phase === 'play') t += dt;

    // steering (critically damped feel)
    const inp = inputVec();
    const k = Math.min(1, dt * 13);
    pl.vy += (inp.cross * L.PLAYER_VMAX - pl.vy) * k;
    pl.vo += (inp.fwd * L.PLAYER_FWD_V - pl.vo) * k;
    pl.y += pl.vy * dt;
    pl.off += pl.vo * dt;
    if (pl.y < L.PLAYER_R) { pl.y = L.PLAYER_R; pl.vy = Math.max(0, pl.vy); }
    if (pl.y > L.CROSS - L.PLAYER_R) { pl.y = L.CROSS - L.PLAYER_R; pl.vy = Math.min(0, pl.vy); }
    const offMax = Math.min(L.OFF_MAX, viewLen * 0.62);
    pl.off = Math.max(L.OFF_MIN, Math.min(offMax, pl.off));
    if (phase !== 'play') return;

    const cx = camX(), px = cx + pl.off;
    invuln = Math.max(0, invuln - dt);

    // thruster trail (world-static particles stream behind)
    if (fxr.chance(0.75)) {
      parts.push({ x: px - 2.5, y: pl.y + fxr.range(-1, 1), vx: fxr.range(-6, 2), vy: fxr.range(-3, 3), life: 0.45, max: 0.45, size: fxr.range(0.6, 1.3), col: '255,111,181', drag: 1 });
    }

    // obstacles
    if (invuln <= 0) {
      let hitAt = null;
      segsNear(px - 16, px + 16, (sg) => {
        if (hitAt) return;
        for (const o of sg.obs) {
          L.obstaclePos(o, t, P_);
          if (L.circleHit(px, pl.y, L.PLAYER_R, P_.x, P_.y, o.r)) { hitAt = [P_.x, P_.y]; break; }
        }
      });
      if (hitAt) { hit(hitAt[0], hitAt[1]); if (phase !== 'play') return; }
    }

    // mines
    segsNear(cx, cx + viewLen + 10, (sg) => {
      if (!sg.info.mines) return;
      sg.info.mines.forEach((m, i) => {
        const key = sg.x0 + ':' + i;
        if (minesDone.has(key) || cx + viewLen < m.x) return;
        minesDone.add(key);
        mines.push({ rx: viewLen + 4, y: m.y, age: 0 });
        ctx.sfx('alarm');
      });
    });
    for (let i = mines.length - 1; i >= 0; i--) {
      const m = mines[i];
      m.age += dt;
      if (m.age > 0.5) {
        const dx = pl.off - m.rx, dy = pl.y - m.y, d = Math.hypot(dx, dy) || 1;
        m.rx += ((dx / d) * L.MINE_SPEED - L.MINE_DRIFT) * dt;
        m.y += (dy / d) * L.MINE_SPEED * dt;
      } else m.rx -= L.MINE_DRIFT * dt;
      const mx = cx + m.rx;
      if (m.age > L.MINE_LIFE || m.rx < -10) {
        emit(mx, m.y, 14, { vx: kin.speed(t), col: '255,154,46', v1: 25 });
        mines.splice(i, 1); continue;
      }
      if (invuln <= 0 && L.circleHit(px, pl.y, L.PLAYER_R, mx, m.y, L.MINE_R)) {
        mines.splice(i, 1);
        emit(mx, m.y, 30, { vx: kin.speed(t), col: '255,120,60', v1: 60 });
        hit(mx, m.y);
        if (phase !== 'play') return;
      }
    }

    // pickups
    for (let i = 0; i < run.dust.length; i++) {
      const d = run.dust[i];
      if (d.x < px - 12) continue;
      if (d.x > px + 12) break;
      if (collected.has(i)) continue;
      if (L.circleHit(px, pl.y, L.PLAYER_R + L.COLLECT_R, d.x, d.y, 0)) {
        collected.add(i);
        if (d.cell) {
          hull = Math.min(P.hull, hull + 1);
          ctx.sfx('powerup');
          say(`ENERGY CELL · HULL ${hull}/${P.hull}`, '54,226,255', 1.3);
          emit(d.x, d.y, 22, { vx: kin.speed(t), col: '54,226,255', v1: 30 });
        } else {
          ctx.sfx('pickup', { volume: 0.5 });
          emit(d.x, d.y, 8, { vx: kin.speed(t), col: '255,226,140', v1: 18, l1: 0.5 });
          if (mood === 'normal') { mood = 'happy'; moodT = 0.35; }
        }
      }
    }

    // checkpoints
    const nextCp = run.checkpoints[cpIndex + 1];
    if (nextCp && px >= nextCp.x) {
      cpIndex++; snapshot = new Set(collected);
      ctx.sfx('checkpoint');
      flash = 0.25; flashCol = '54,226,255';
      mood = 'happy'; moodT = 1.2;
      say(`CHECKPOINT ${cpIndex + 1}/${run.checkpoints.length} SAVED`, '54,226,255', 1.8);
    }

    // incoming pattern banner
    const nx = L.nextSegment(run, px);
    if (nx && !announced.has(nx.x0) && nx.x0 - cx < viewLen * 1.05) {
      announced.add(nx.x0);
      const name = nx.kind === 'sine' && nx.info.helix ? 'DOUBLE HELIX STREAM' : NAMES[nx.kind];
      banner = { text: 'INCOMING · ' + name, life: 1.8, max: 1.8, hot: nx.kind === 'mines' || nx.kind === 'ring' };
      if (nx.kind === 'mines') ctx.sfx('alarm');
    }

    if (px >= run.goalX) finish();
  }

  // ---------- rendering ----------
  function drawBackground() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = core ? '#070310' : '#02050b';
    c.fillRect(0, 0, W, H);
    const cx = camX();
    alongMatrix();
    if (neb) {
      const tw = neb._tw;
      const off = (((cx * s * 0.06) % tw) + tw) % tw;
      c.drawImage(neb, 0, 0, neb.width, neb.height, -off, 0, tw, neb._th);
      c.drawImage(neb, 0, 0, neb.width, neb.height, tw - off, 0, tw, neb._th);
    }
    const sp = kin.speed(t);
    const streak = phase === 'play' || phase === 'done' ? sp / 90 : 0;
    for (const st of stars) {
      const a = (((st.u * alongLen - cx * s * st.z) % alongLen) + alongLen) % alongLen;
      const v = st.v * crossLen;
      const tw = 0.55 + 0.45 * Math.sin(anim * 2 + st.tw);
      c.fillStyle = st.layer === 2 ? `rgba(200,230,255,${0.8 * tw})` : st.layer === 1 ? `rgba(160,200,255,${0.6 * tw})` : `rgba(140,160,220,${0.45 * tw})`;
      const len = Math.max(st.size, streak * st.z * 60);
      c.fillRect(a, v, len, st.size);
    }
  }

  function drawCorridor() {
    const cx = camX();
    const x0 = cx - 5, x1 = cx + viewLen + 5;
    if (core) {
      // glowing conduit walls of the core tunnel
      for (const y of [-1.5, L.CROSS + 1.5]) {
        c.fillStyle = 'rgba(255,111,181,0.10)'; c.fillRect(x0, y - 3, x1 - x0, 6);
        c.fillStyle = 'rgba(255,111,181,0.55)'; c.fillRect(x0, y - 0.35, x1 - x0, 0.7);
        c.fillStyle = 'rgba(54,226,255,0.9)';
        const step = 22, ph = (anim * 70) % step;
        for (let x = Math.floor(x0 / step) * step - ph; x < x1; x += step) c.fillRect(x, y - 0.5, 6, 1);
      }
    } else {
      c.strokeStyle = 'rgba(255,154,46,0.28)'; c.lineWidth = 0.35; c.setLineDash([3, 4]);
      c.beginPath(); c.moveTo(x0, 0); c.lineTo(x1, 0); c.moveTo(x0, L.CROSS); c.lineTo(x1, L.CROSS); c.stroke();
      c.setLineDash([]);
    }
    // checkpoint gates + goal
    run.checkpoints.forEach((cp, i) => {
      if (cp.x < x0 - 4 || cp.x > x1 + 4) return;
      const done = i <= cpIndex;
      gate(cp.x, done ? '70,240,160' : '54,226,255', `CP ${i + 1}`);
    });
    if (run.goalX > x0 - 4 && run.goalX < x1 + 4) gate(run.goalX, '255,111,181', 'GOAL');
  }

  function gate(x, col, label) {
    const pulse = 0.6 + 0.4 * Math.sin(anim * 6);
    c.fillStyle = `rgba(${col},${0.07 * pulse})`; c.fillRect(x - 3, 0, 6, L.CROSS);
    c.fillStyle = `rgba(${col},${0.6 * pulse})`; c.fillRect(x - 0.25, 0, 0.5, L.CROSS);
    for (let y = 0; y <= L.CROSS; y += 10) { c.fillStyle = `rgba(${col},0.95)`; c.fillRect(x - 0.9, y - 0.9, 1.8, 1.8); }
    void label;
  }

  function drawPickups() {
    const cx = camX();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < run.dust.length; i++) {
      const d = run.dust[i];
      if (d.x < cx - 5) continue;
      if (d.x > cx + viewLen + 5) break;
      if (collected.has(i)) continue;
      const tw = 0.75 + 0.25 * Math.sin(anim * 5 + i);
      if (d.cell) {
        const g = c.createRadialGradient(d.x, d.y, 0, d.x, d.y, 5);
        g.addColorStop(0, 'rgba(54,226,255,0.55)'); g.addColorStop(1, 'rgba(54,226,255,0)');
        c.fillStyle = g; c.fillRect(d.x - 5, d.y - 5, 10, 10);
        c.strokeStyle = `rgba(150,240,255,${tw})`; c.lineWidth = 0.45;
        c.beginPath();
        for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + anim; const X = d.x + Math.cos(a) * 2.4, Y = d.y + Math.sin(a) * 2.4; if (k) c.lineTo(X, Y); else c.moveTo(X, Y); }
        c.closePath(); c.stroke();
        c.fillStyle = 'rgba(200,250,255,0.9)'; c.fillRect(d.x - 0.5, d.y - 1.2, 1, 2.4);
      } else {
        const r = 1.6 * tw;
        c.fillStyle = 'rgba(255,214,120,0.18)'; c.beginPath(); c.arc(d.x, d.y, 2.6, 0, TAU); c.fill();
        c.fillStyle = `rgba(255,240,190,${tw})`;
        c.beginPath();
        c.moveTo(d.x, d.y - r * 1.6); c.lineTo(d.x + r * 0.4, d.y - r * 0.4); c.lineTo(d.x + r * 1.6, d.y);
        c.lineTo(d.x + r * 0.4, d.y + r * 0.4); c.lineTo(d.x, d.y + r * 1.6); c.lineTo(d.x - r * 0.4, d.y + r * 0.4);
        c.lineTo(d.x - r * 1.6, d.y); c.lineTo(d.x - r * 0.4, d.y - r * 0.4); c.closePath(); c.fill();
      }
    }
    c.globalCompositeOperation = 'source-over';
  }

  function drawRocks() {
    const cx = camX(), x0 = cx - 14, x1 = cx + viewLen + 14;
    const light = portrait ? [0.45, -0.35] : [-0.35, -0.45];
    segsNear(x0, x1, (sg) => {
      for (const o of sg.obs) {
        L.obstaclePos(o, t, P_);
        if (P_.x < x0 || P_.x > x1 || P_.y < -14 || P_.y > L.CROSS + 14) continue;
        const rot = o.rot0 + o.spin * t;
        if (o.streak && o.vy) {
          const dir = Math.sign(o.vy);
          const g = c.createLinearGradient(P_.x, P_.y, P_.x, P_.y - dir * o.vr * 4);
          g.addColorStop(0, 'rgba(255,154,46,0.35)'); g.addColorStop(1, 'rgba(255,154,46,0)');
          c.fillStyle = g; c.fillRect(P_.x - o.vr * 0.7, Math.min(P_.y, P_.y - dir * o.vr * 4), o.vr * 1.4, o.vr * 4);
        }
        c.save();
        c.translate(P_.x, P_.y); c.rotate(rot); c.scale(o.vr, o.vr);
        const lx = light[0] * Math.cos(-rot) - light[1] * Math.sin(-rot), ly = light[0] * Math.sin(-rot) + light[1] * Math.cos(-rot);
        const g = c.createRadialGradient(lx, ly, 0.05, 0, 0, 1.15);
        if (core) { g.addColorStop(0, '#b58cff'); g.addColorStop(0.55, '#3c2166'); g.addColorStop(1, '#120a22'); }
        else { g.addColorStop(0, '#a49a8c'); g.addColorStop(0.55, '#4b4642'); g.addColorStop(1, '#17161b'); }
        c.fillStyle = g; c.fill(SHAPES[o.shape]);
        c.lineWidth = 0.08; c.strokeStyle = core ? 'rgba(54,226,255,0.75)' : 'rgba(255,154,46,0.55)'; c.stroke(SHAPES[o.shape]);
        c.fillStyle = 'rgba(0,0,0,0.28)'; c.fill(CRATERS[o.shape]);
        c.restore();
      }
    });
  }

  function drawMines() {
    const cx = camX();
    for (const m of mines) {
      const x = cx + m.rx, blink = Math.sin(anim * (m.age > L.MINE_LIFE - 1.5 ? 30 : 12)) > 0;
      c.save(); c.translate(x, m.y); c.rotate(anim * 3);
      c.strokeStyle = 'rgba(255,154,46,0.9)'; c.lineWidth = 0.5;
      for (let k = 0; k < 6; k++) { const a = k * TAU / 6; c.beginPath(); c.moveTo(Math.cos(a) * 2.2, Math.sin(a) * 2.2); c.lineTo(Math.cos(a) * 4, Math.sin(a) * 4); c.stroke(); }
      c.fillStyle = '#3a1608'; c.beginPath(); c.arc(0, 0, 2.6, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = blink ? '#ff4d6a' : '#7a1d2a'; c.beginPath(); c.arc(0, 0, 1.1, 0, TAU); c.fill();
      c.restore();
      c.strokeStyle = `rgba(255,77,106,${0.25 + 0.2 * Math.sin(anim * 8)})`; c.lineWidth = 0.3;
      c.beginPath(); c.arc(x, m.y, L.MINE_R + L.PLAYER_R, 0, TAU); c.stroke();
    }
  }

  function drawParticles() {
    c.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      const a = Math.max(0, p.life / p.max);
      c.fillStyle = `rgba(${p.col},${a})`;
      const sz = p.size * (0.5 + a * 0.5);
      c.fillRect(p.x - sz / 2, p.y - sz / 2, sz, sz);
    }
    c.globalCompositeOperation = 'source-over';
  }

  function drawPlayer(shx, shy) {
    if (phase === 'wreck' || phase === 'dead') return;
    if (invuln > 0 && Math.floor(invuln * 12) % 2 === 0) return;
    const [x, y] = toScreen(camX() + pl.off, pl.y);
    const sc = (L.PLAYER_VIS_R * s) / 16;
    screenMatrix();
    c.translate(shx, shy);
    c.save(); c.translate(x, y); c.scale(sc, sc);
    c.globalCompositeOperation = 'lighter';
    if (portrait) lunaThruster(c, 0, 8, { t: anim, moving: true });
    else { c.save(); c.rotate(Math.PI / 2); lunaThruster(c, 0, 10, { t: anim, moving: true }); c.restore(); }
    c.globalCompositeOperation = 'source-over';
    c.restore();
    const lateral = pl.vy / L.PLAYER_VMAX;
    drawLuna(c, x, y + 8 * sc, { t: anim, scale: sc, mood, hover: false, shadow: false, tilt: portrait ? lateral : lateral * 0.6, face: 1 });
    // hit radius ring while invulnerable (fair feedback)
    if (invuln > 0) {
      c.strokeStyle = 'rgba(54,226,255,0.5)'; c.lineWidth = 1.5;
      c.beginPath(); c.arc(x, y, L.PLAYER_R * s + 4, 0, TAU); c.stroke();
    }
  }

  function drawHUD() {
    screenMatrix();
    const px = camX() + pl.off;
    const prog = Math.max(0, Math.min(1, px / run.goalX));
    // top strip
    c.fillStyle = 'rgba(4,10,18,0.82)'; c.fillRect(0, 0, W, HUD - 6);
    c.fillStyle = 'rgba(54,226,255,0.35)'; c.fillRect(0, HUD - 7, W, 1);
    const narrow = W < 560;
    const bx = narrow ? 10 : 170, bw = W - bx - (narrow ? 10 : 200), by = narrow ? 26 : 15, bh = 8;
    c.fillStyle = '#03080f'; c.fillRect(bx, by, bw, bh);
    c.strokeStyle = 'rgba(47,90,130,1)'; c.lineWidth = 1; c.strokeRect(bx + 0.5, by + 0.5, bw - 1, bh - 1);
    const pg = c.createLinearGradient(bx, 0, bx + bw, 0);
    pg.addColorStop(0, '#1b7f99'); pg.addColorStop(1, core ? '#ff6fb5' : '#36e2ff');
    c.fillStyle = pg; c.fillRect(bx + 1, by + 1, (bw - 2) * prog, bh - 2);
    run.checkpoints.forEach((cp, i) => {
      const x = bx + (cp.x / run.goalX) * bw;
      c.fillStyle = i <= cpIndex ? '#46f0a0' : '#36e2ff';
      c.beginPath(); c.moveTo(x, by - 4); c.lineTo(x + 4, by + bh / 2); c.lineTo(x, by + bh + 4); c.lineTo(x - 4, by + bh / 2); c.fill();
    });
    c.fillStyle = '#ff6fb5'; c.fillRect(bx + bw - 3, by - 4, 3, bh + 8);
    c.fillStyle = '#eaf6ff'; c.beginPath(); c.arc(bx + prog * bw, by + bh / 2, 4, 0, TAU); c.fill();

    c.font = '12px "Share Tech Mono", monospace'; c.textBaseline = 'middle';
    // hull pips
    c.fillStyle = '#8fb0c8'; c.textAlign = 'left';
    const hy = narrow ? 11 : 19;
    c.fillText('HULL', 10, hy);
    for (let i = 0; i < P.hull; i++) {
      const x = 46 + i * 20;
      c.fillStyle = i < hull ? (hull === 1 ? '#ff4d6a' : '#46f0a0') : '#16263a';
      c.beginPath(); c.moveTo(x + 4, hy - 6); c.lineTo(x + 16, hy - 6); c.lineTo(x + 12, hy + 6); c.lineTo(x, hy + 6); c.closePath(); c.fill();
    }
    // stardust + speed
    const got = [...collected].filter((i) => !run.dust[i].cell).length;
    c.textAlign = 'right';
    c.fillStyle = got >= run.dustNeeded ? '#46f0a0' : '#ffd24a';
    c.fillText(`✦ ${got}/${run.dustNeeded}`, W - 10, hy);
    if (!narrow) {
      c.fillStyle = '#8fb0c8';
      c.fillText(`VEL ${Math.round(kin.speed(t) * 3)} · ${Math.round(prog * 100)}%`, W - 80, hy);
    } else {
      c.fillStyle = '#8fb0c8'; c.textAlign = 'center';
      c.fillText(`${Math.round(prog * 100)}%`, W / 2, hy);
    }

    // banner
    if (banner) {
      const a = Math.min(1, banner.life / 0.3, (banner.max - banner.life) / 0.15 + 0.2);
      c.textAlign = 'center';
      c.font = `700 ${narrow ? 13 : 16}px Orbitron, sans-serif`;
      const col = banner.hot ? '255,154,46' : '255,210,74';
      const tw = c.measureText(banner.text).width + 36;
      const y = HUD + 22;
      c.fillStyle = `rgba(20,10,0,${0.7 * a})`;
      c.beginPath(); c.moveTo(W / 2 - tw / 2 + 10, y - 14); c.lineTo(W / 2 + tw / 2, y - 14); c.lineTo(W / 2 + tw / 2 - 10, y + 14); c.lineTo(W / 2 - tw / 2, y + 14); c.closePath(); c.fill();
      c.strokeStyle = `rgba(${col},${a})`; c.lineWidth = 1; c.stroke();
      c.fillStyle = `rgba(${col},${a})`;
      c.fillText(banner.text, W / 2, y + 1);
    }
    if (toast) {
      const a = Math.min(1, toast.life / 0.3);
      c.textAlign = 'center';
      c.font = `700 ${narrow ? 14 : 18}px Orbitron, sans-serif`;
      c.fillStyle = `rgba(${toast.color},${a})`;
      c.fillText(toast.text, W / 2, H * 0.72);
    }
    if (phase === 'intro') {
      c.fillStyle = 'rgba(2,5,11,0.45)'; c.fillRect(0, HUD, W, H - HUD);
      c.textAlign = 'center';
      c.font = `900 ${narrow ? 30 : 44}px Orbitron, sans-serif`;
      c.fillStyle = '#36e2ff';
      c.fillText(phaseLeft > 0.6 ? String(Math.ceil(phaseLeft - 0.6)) : 'LAUNCH', W / 2, H * 0.42);
      c.font = `${narrow ? 13 : 15}px "Share Tech Mono", monospace`;
      c.fillStyle = '#eaf6ff';
      c.fillText(ctx.isTouch ? 'DRAG ANYWHERE TO STEER' : 'WASD / ARROWS TO STEER · DRAG ALSO WORKS', W / 2, H * 0.42 + 40);
      c.fillStyle = '#ffd24a';
      c.fillText(`COLLECT ${run.dustNeeded} STARDUST FOR A BONUS · ${run.checkpoints.length} CHECKPOINT${run.checkpoints.length === 1 ? '' : 'S'}`, W / 2, H * 0.42 + 64);
    }
    // relative joystick
    if (stick.on) {
      c.strokeStyle = 'rgba(54,226,255,0.45)'; c.lineWidth = 2;
      c.beginPath(); c.arc(stick.ax, stick.ay, STICK_R, 0, TAU); c.stroke();
      let dx = stick.x - stick.ax, dy = stick.y - stick.ay; const d = Math.hypot(dx, dy);
      if (d > STICK_R) { dx *= STICK_R / d; dy *= STICK_R / d; }
      c.fillStyle = 'rgba(54,226,255,0.35)'; c.beginPath(); c.arc(stick.ax + dx, stick.ay + dy, 20, 0, TAU); c.fill();
      c.strokeStyle = '#36e2ff'; c.stroke();
    }
    if (flash > 0) { c.fillStyle = `rgba(${flashCol},${Math.min(0.35, flash * 0.6)})`; c.fillRect(0, 0, W, H); }
  }

  function render() {
    if (!W) return;
    drawBackground();
    let shx = 0, shy = 0;
    if (!reduced && shake > 0) { const m = shake * shake * 12; shx = fxr.range(-m, m); shy = fxr.range(-m, m); }
    worldMatrix(shx, shy);
    drawCorridor();
    drawPickups();
    drawRocks();
    drawMines();
    drawParticles();
    drawPlayer(shx, shy);
    drawHUD();
  }

  function setStatusText() {
    const px = camX() + pl.off;
    const txt = phase === 'intro' ? 'Stand by for launch…'
      : `Reach the beacon · ${Math.round(Math.min(1, px / run.goalX) * 100)}% · checkpoint ${Math.max(0, cpIndex + 1)}/${run.checkpoints.length}`;
    const coarse = txt.replace(/\d+%/, (m) => `${Math.floor(parseInt(m, 10) / 5) * 5}%`);
    if (coarse !== lastStatus) { lastStatus = coarse; ctx.setStatus(coarse); }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (paused || ctx.isPaused()) return;
    let rem = dt;
    while (rem > 1e-6) { const h = Math.min(rem, 1 / 90); update(h); rem -= h; }
    render();
    setStatusText();
  }
  raf = requestAnimationFrame(frame);

  return {
    destroy() {
      cancelAnimationFrame(raf); raf = 0;
      clearTimeout(finishTimer);
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      cv.removeEventListener('pointerdown', onDown);
      cv.removeEventListener('pointermove', onMove);
      cv.removeEventListener('pointerup', onUp);
      cv.removeEventListener('pointercancel', onUp);
    },
    pause() { paused = true; keys.clear(); stick.on = false; cancelAnimationFrame(raf); raf = 0; },
    resume() {
      if (!paused) return;
      paused = false; last = performance.now();
      if (!raf) raf = requestAnimationFrame(frame);
    },
    hint() { return L.describeSegment(L.nextSegment(run, camX() + pl.off), portrait); },
    debugSolve() { if (phase !== 'done') { t = kin.T; finish(); } },
    // test hooks (not part of the contract)
    _state: () => ({ t, phase, hull, hits, respawns, y: pl.y, off: pl.off, cpIndex, dust: collected.size, portrait }),
  };
}
