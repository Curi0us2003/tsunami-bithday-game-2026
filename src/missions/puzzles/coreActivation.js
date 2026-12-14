// LEVEL 7 finale — Activate the Memory Core.
// Lock each spinning ring when its notch crosses the core's beam (Space / click / tap).
// Timing logic is in ./coreActivation.logic.js (pure, unit-tested).
import './coreActivation.css';
import { drawLuna, heart } from '../../entities/sprites.js';
import * as L from './coreActivation.logic.js';

export const id = 'coreActivation';
export const PARAMS = L.PARAMS;

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;

export function mount(root, ctx) {
  const P = L.getParams(ctx.difficulty, ctx.variant);
  const rng = ctx.rng.fork(3);
  const fx = ctx.rng.fork(4);
  let rings = L.generateRings(P, rng);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  ctx.setSize('full');

  root.innerHTML = `
  <div class="pz-coreActivation">
    <canvas class="ca-cv" role="img" aria-label="Memory core with spinning lock rings"></canvas>
    <div class="ca-hud">
      <div class="ca-rings" aria-live="polite"></div>
      <button class="mp-btn mp-primary ca-lock" type="button">LOCK RING <small>SPACE</small></button>
    </div>
  </div>`;
  const wrapEl = root.querySelector('.pz-coreActivation');
  const cv = wrapEl.querySelector('canvas');
  const c = cv.getContext('2d');
  const lockBtn = wrapEl.querySelector('.ca-lock');
  const ringsEl = wrapEl.querySelector('.ca-rings');

  // ---------- state ----------
  let t = 0, anim = 0, locked = 0, misses = 0;
  let phase = 'play', igniteT = 0, cooldown = 0;
  let paused = false, raf = 0, last = performance.now();
  let shake = 0, flash = 0, flashCol = '255,111,181';
  let charge = 0; // visual core charge 0..1 (eases toward locked/rings)
  let completeTimer = 0;
  const ringFx = rings.map(() => ({ lockGlow: 0, missGlow: 0, spinOff: 0 }));
  const parts = [];
  const waves = []; // shockwaves { r, life, col }
  const stars = Array.from({ length: 140 }, () => ({ x: fx.next(), y: fx.next(), s: fx.range(0.5, 1.6), tw: fx.range(0, TAU) }));
  let lunaMood = 'think', lunaMoodT = 0;

  // ---------- layout ----------
  let W = 0, H = 0, dpr = 1, cx = 0, cy = 0, coreR = 30, ringR = [], ringW = 12;
  function layout() {
    const r = wrapEl.getBoundingClientRect();
    if (r.width < 10 || r.height < 10) return;
    W = r.width; H = r.height; dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    const bottomUI = 78;
    cx = W / 2; cy = (H - bottomUI) / 2 + 14;
    const maxR = Math.max(60, Math.min(W / 2 - 14, (H - bottomUI) / 2 - 6));
    coreR = maxR * 0.2;
    ringW = Math.max(8, Math.min(18, maxR * 0.07));
    const span = maxR - coreR - ringW;
    ringR = rings.map((_, i) => coreR + ringW * 1.2 + (span * (i + 0.6)) / rings.length);
  }
  const ro = new ResizeObserver(layout);
  ro.observe(wrapEl);
  layout();

  function renderRingList() {
    ringsEl.innerHTML = rings.map((_, i) => {
      const idx = rings.length - 1 - i; // display in lock order
      const st = i < locked ? 'on' : i === locked ? 'act' : '';
      return `<i class="${st}" title="Ring ${idx + 1}"></i>`;
    }).join('') + `<span>${locked}/${rings.length} LOCKED</span>`;
  }
  renderRingList();
  ctx.setStatus(`Lock all ${rings.length} rings: press when the glowing ring's gap crosses the beam.`);
  ctx.timer.start(P.time, () => ctx.fail('The core destabilised — memory lost'));

  // ---------- particles ----------
  function burstAlongBeam(fromR, n, col) {
    for (let i = 0; i < n && parts.length < 700; i++) {
      const spread = fx.range(-0.12, 0.12);
      const r0 = fromR + fx.range(-ringW, ringW);
      parts.push({ kind: 'beam', r: r0, a: L.BEAM * RAD + spread * (r0 / fromR) * 0.4, v: fx.range(120, 380), life: fx.range(0.5, 1.1), max: 1, col, size: fx.range(1.5, 3.5) });
      parts[parts.length - 1].max = parts[parts.length - 1].life;
    }
  }
  function burstAt(x, y, n, col, speed = 220, life = 1) {
    for (let i = 0; i < n && parts.length < 700; i++) {
      const a = fx.range(0, TAU), v = fx.range(speed * 0.2, speed);
      parts.push({ kind: 'free', x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: fx.range(life * 0.4, life), max: life, col, size: fx.range(1.2, 3) });
    }
  }

  // ---------- actions ----------
  function tryLock() {
    if (phase !== 'play' || paused || ctx.isPaused() || cooldown > 0) return;
    cooldown = 0.22;
    const res = L.attemptLock(locked, t, rings, P);
    if (res.result === 'lock' || res.result === 'done') {
      locked = res.locked;
      const i = res.ring;
      ringFx[i].lockGlow = 1;
      waves.push({ r: ringR[i], life: 0.9, max: 0.9, col: '255,111,181' });
      burstAlongBeam(ringR[i], 60, fx.chance(0.5) ? '255,111,181' : '54,226,255');
      const nx = cx + Math.cos(L.BEAM * RAD) * ringR[i], ny = cy + Math.sin(L.BEAM * RAD) * ringR[i];
      burstAt(nx, ny, 30, '255,220,240', 260, 0.7);
      flash = 0.5; flashCol = '255,111,181';
      shake = Math.max(shake, 0.35);
      ctx.sfx('unlock');
      setTimeout(() => !paused && phase !== 'gone' && ctx.sfx('heartbeat'), 180);
      lunaMood = 'happy'; lunaMoodT = 1.2;
      if (res.result === 'done') ignite();
    } else {
      misses++;
      const i = res.ring;
      ringFx[i].missGlow = 1;
      flash = 0.4; flashCol = '255,77,106';
      shake = Math.max(shake, 0.7);
      ctx.sfx('bad');
      ctx.mistake();
      lunaMood = 'sad'; lunaMoodT = 1;
      if (res.released >= 0) {
        rings[res.released] = L.release(rings[res.released], t);
        ringFx[res.released].spinOff = 1;
        ringFx[res.released].lockGlow = 0;
        ctx.sfx('powerdown');
      }
      locked = res.locked;
      ctx.damage(P.missDamage);
    }
    renderRingList();
  }

  function ignite() {
    phase = 'ignite'; igniteT = 0;
    ctx.timer.stop();
    lockBtn.disabled = true;
    ctx.sfx('powerup');
    lunaMood = 'love'; lunaMoodT = 99;
    ctx.setStatus('MEMORY CORE ONLINE');
    completeTimer = setTimeout(() => {
      phase = 'gone';
      ctx.complete({
        bonus: { perfect: { label: 'No missed locks', achieved: misses === 0 } },
        message: 'The Memory Core is alive — every memory restored',
      });
    }, 2800);
  }

  // ---------- input ----------
  function onPointer(e) { if (e.button !== undefined && e.button > 0) return; e.preventDefault(); tryLock(); }
  cv.addEventListener('pointerdown', onPointer);
  const onBtn = (e) => { e.preventDefault(); tryLock(); };
  lockBtn.addEventListener('pointerdown', onBtn);
  lockBtn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); } });

  // ---------- update ----------
  function update(dt) {
    anim += dt;
    if (phase === 'play') t += dt;
    cooldown = Math.max(0, cooldown - dt);
    shake = Math.max(0, shake - dt * 2.2);
    flash = Math.max(0, flash - dt * 1.6);
    if (lunaMoodT > 0 && (lunaMoodT -= dt) <= 0) lunaMood = phase === 'play' ? 'think' : 'love';
    const target = phase === 'play' ? locked / rings.length : 1;
    charge += (target - charge) * Math.min(1, dt * 3);
    for (const f of ringFx) { f.lockGlow = Math.max(0, f.lockGlow - dt * 1.4); f.missGlow = Math.max(0, f.missGlow - dt * 2.2); f.spinOff = Math.max(0, f.spinOff - dt * 1.5); }
    for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.life -= dt; w.r += dt * 520; if (w.life <= 0) waves.splice(i, 1); }
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life -= dt;
      if (p.life <= 0) { parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
      if (p.kind === 'beam') { p.r -= p.v * dt; p.v *= 1 + dt * 1.5; if (p.r < coreR * 0.6) { p.life = 0; } }
      else { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - dt * 1.8; p.vy *= 1 - dt * 1.8; }
    }
    if (phase === 'ignite') {
      igniteT += dt;
      if (igniteT < 1.6 && fx.chance(0.9)) {
        const a = fx.range(0, TAU);
        const R = ringR[ringR.length - 1] + 30;
        parts.push({ kind: 'free', x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R, vx: -Math.cos(a) * 320, vy: -Math.sin(a) * 320, life: 0.7, max: 0.7, col: fx.chance(0.5) ? '255,111,181' : '54,226,255', size: 2.5 });
      }
      if (igniteT > 0.9 && !ignited) {
        ignited = true;
        burstAt(cx, cy, 220, '255,111,181', 600, 1.8);
        burstAt(cx, cy, 120, '54,226,255', 450, 1.5);
        burstAt(cx, cy, 80, '255,240,250', 300, 1.2);
        waves.push({ r: coreR, life: 1.2, max: 1.2, col: '255,111,181' }, { r: coreR * 0.5, life: 1.4, max: 1.4, col: '54,226,255' });
        flash = 1; flashCol = '255,200,230'; shake = 1;
        ctx.sfx('success');
      }
    }
  }
  let ignited = false;

  // ---------- drawing ----------
  function drawBackground() {
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, Math.max(W, H) * 0.75);
    g.addColorStop(0, `rgba(${Math.round(40 + 50 * charge)},10,${Math.round(40 + 20 * charge)},1)`);
    g.addColorStop(0.45, '#070512');
    g.addColorStop(1, '#010206');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
    for (const s of stars) {
      const a = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(anim * 1.5 + s.tw));
      c.fillStyle = `rgba(200,220,255,${a})`; c.fillRect(s.x * W, s.y * H, s.s, s.s);
    }
  }

  function glowArc(r, a0, a1, width, col, alpha, glow = 2.6) {
    c.strokeStyle = `rgba(${col},${alpha * 0.18})`; c.lineWidth = width * glow;
    c.beginPath(); c.arc(cx, cy, r, a0, a1); c.stroke();
    c.strokeStyle = `rgba(${col},${alpha})`; c.lineWidth = width;
    c.beginPath(); c.arc(cx, cy, r, a0, a1); c.stroke();
  }

  function drawBeam() {
    const outer = ringR[ringR.length - 1] + ringW * 2;
    const ang = L.BEAM * RAD;
    const ex = cx + Math.cos(ang) * outer, ey = cy + Math.sin(ang) * outer;
    c.globalCompositeOperation = 'lighter';
    const pulse = 0.75 + 0.25 * Math.sin(anim * 8);
    const wBeam = 4 + charge * 10;
    const g = c.createLinearGradient(cx, cy, ex, ey);
    g.addColorStop(0, `rgba(255,111,181,${0.55 * pulse})`); g.addColorStop(1, 'rgba(54,226,255,0.05)');
    c.strokeStyle = g; c.lineCap = 'round';
    c.lineWidth = wBeam * 3; c.globalAlpha = 0.25; c.beginPath(); c.moveTo(cx, cy); c.lineTo(ex, ey); c.stroke();
    c.globalAlpha = 1; c.lineWidth = Math.max(2, wBeam * 0.35); c.beginPath(); c.moveTo(cx, cy); c.lineTo(ex, ey); c.stroke();
    c.lineCap = 'butt';
    c.globalCompositeOperation = 'source-over';
  }

  function drawRings() {
    const win = P.windowDeg * RAD;
    const ai = L.activeIndex(rings, locked);
    c.lineCap = 'butt';
    rings.forEach((r, i) => {
      const R = ringR[i];
      const isLocked = i > ai && ai >= 0 ? true : ai < 0;
      const isActive = i === ai;
      const f = ringFx[i];
      const notch = (isLocked ? L.BEAM : L.ringAngle(r, t)) * RAD;
      const a0 = notch + win, a1 = notch - win + TAU;
      // base groove
      c.strokeStyle = 'rgba(20,40,64,0.9)'; c.lineWidth = ringW + 4;
      c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.stroke();
      let col = '90,120,150', alpha = 0.55, glow = 1.6;
      if (isActive) { col = '54,226,255'; alpha = 0.95; glow = 3; }
      if (isLocked) { col = '255,111,181'; alpha = 0.9; glow = 3.2; }
      if (f.missGlow > 0) { col = '255,77,106'; alpha = 1; }
      c.globalCompositeOperation = isActive || isLocked ? 'lighter' : 'source-over';
      glowArc(R, a0, a1, ringW * 0.62, col, alpha, glow);
      // tech segmentation
      c.strokeStyle = 'rgba(2,6,12,0.85)'; c.lineWidth = ringW * 0.7;
      c.setLineDash([2, isActive ? 16 : 22]);
      c.lineDashOffset = isLocked ? -anim * 60 : 0;
      c.beginPath(); c.arc(cx, cy, R, a0, a1); c.stroke();
      c.setLineDash([]);
      c.globalCompositeOperation = 'source-over';
      // notch edge caps
      for (const e of [a0, a1]) {
        const x0 = cx + Math.cos(e) * (R - ringW * 0.75), y0 = cy + Math.sin(e) * (R - ringW * 0.75);
        const x1 = cx + Math.cos(e) * (R + ringW * 0.75), y1 = cy + Math.sin(e) * (R + ringW * 0.75);
        c.strokeStyle = isActive ? '#eaf6ff' : `rgba(${col},0.9)`; c.lineWidth = 2;
        c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke();
      }
      if (isActive) {
        // lock window brackets on the beam
        const bw = win;
        const b0 = L.BEAM * RAD - bw, b1 = L.BEAM * RAD + bw;
        const inside = L.isAligned(r, t, P.windowDeg);
        c.strokeStyle = inside ? 'rgba(70,240,160,0.95)' : 'rgba(255,210,74,0.7)'; c.lineWidth = 2;
        for (const rr of [R - ringW * 1.15, R + ringW * 1.15]) { c.beginPath(); c.arc(cx, cy, rr, b0, b1); c.stroke(); }
        for (const b of [b0, b1]) {
          c.beginPath(); c.moveTo(cx + Math.cos(b) * (R - ringW * 1.15), cy + Math.sin(b) * (R - ringW * 1.15));
          c.lineTo(cx + Math.cos(b) * (R - ringW * 0.8), cy + Math.sin(b) * (R - ringW * 0.8)); c.stroke();
          c.beginPath(); c.moveTo(cx + Math.cos(b) * (R + ringW * 1.15), cy + Math.sin(b) * (R + ringW * 1.15));
          c.lineTo(cx + Math.cos(b) * (R + ringW * 0.8), cy + Math.sin(b) * (R + ringW * 0.8)); c.stroke();
        }
        // direction chevrons riding the ring
        const dir = Math.sign(L.ringSpeed(r, t)) || 1;
        c.fillStyle = 'rgba(54,226,255,0.8)';
        for (let k = 1; k <= 3; k++) {
          const a = notch + Math.PI + dir * k * 0.12;
          const x = cx + Math.cos(a) * (R + ringW * 1.5), y = cy + Math.sin(a) * (R + ringW * 1.5);
          c.save(); c.translate(x, y); c.rotate(a + (dir > 0 ? Math.PI / 2 : -Math.PI / 2));
          c.globalAlpha = 0.3 + k * 0.2;
          c.beginPath(); c.moveTo(0, -4); c.lineTo(4, 2); c.lineTo(-4, 2); c.closePath(); c.fill();
          c.restore();
        }
        c.globalAlpha = 1;
      }
      if (isLocked) {
        // energy bridge through the aligned notch
        c.globalCompositeOperation = 'lighter';
        const g = c.createRadialGradient(cx, cy - R, 0, cx, cy - R, ringW * 2.2);
        g.addColorStop(0, `rgba(255,200,230,${0.5 + 0.3 * Math.sin(anim * 6 + i)})`); g.addColorStop(1, 'rgba(255,111,181,0)');
        c.fillStyle = g; c.fillRect(cx - ringW * 2.2, cy - R - ringW * 2.2, ringW * 4.4, ringW * 4.4);
        c.globalCompositeOperation = 'source-over';
      }
      if (f.lockGlow > 0) glowArc(R, 0, TAU, ringW * (1 + f.lockGlow), '255,111,181', f.lockGlow * 0.6, 2);
      if (f.spinOff > 0) glowArc(R, 0, TAU, ringW * 0.5, '255,77,106', f.spinOff * 0.7, 2);
    });
  }

  function heartPath(x, y, s) {
    c.beginPath();
    c.moveTo(x, y + s * 0.85);
    c.bezierCurveTo(x - s * 1.5, y - s * 0.1, x - s * 0.75, y - s * 1.25, x, y - s * 0.55);
    c.bezierCurveTo(x + s * 0.75, y - s * 1.25, x + s * 1.5, y - s * 0.1, x, y + s * 0.85);
    c.closePath();
  }

  function drawCore() {
    const beat = (() => { const p = (anim * (1 + charge * 0.6)) % 1; return Math.exp(-p * 9) + 0.6 * Math.exp(-Math.max(0, p - 0.22) * 9) * (p > 0.22 ? 1 : 0); })();
    const ign = phase === 'ignite' || phase === 'gone' ? Math.min(1, igniteT / 1.2) : 0;
    const s = coreR * (0.62 + 0.08 * beat + 0.25 * ign);
    c.globalCompositeOperation = 'lighter';
    // bloom
    const bloomR = coreR * (2.2 + charge * 1.6 + ign * 6);
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, bloomR);
    g.addColorStop(0, `rgba(255,111,181,${0.35 + 0.25 * beat + 0.3 * ign})`);
    g.addColorStop(0.4, `rgba(255,111,181,${0.12 + 0.1 * charge})`);
    g.addColorStop(1, 'rgba(255,111,181,0)');
    c.fillStyle = g; c.fillRect(cx - bloomR, cy - bloomR, bloomR * 2, bloomR * 2);
    if (ign > 0) {
      // rotating light rays
      c.save(); c.translate(cx, cy); c.rotate(anim * 0.4);
      for (let k = 0; k < 12; k++) {
        c.rotate(TAU / 12);
        const len = coreR * (3 + 6 * ign);
        const rg = c.createLinearGradient(0, 0, len, 0);
        rg.addColorStop(0, `rgba(255,220,240,${0.35 * ign})`); rg.addColorStop(1, 'rgba(54,226,255,0)');
        c.fillStyle = rg; c.beginPath(); c.moveTo(0, 0); c.lineTo(len, -coreR * 0.25); c.lineTo(len, coreR * 0.25); c.closePath(); c.fill();
      }
      c.restore();
    }
    c.globalCompositeOperation = 'source-over';
    // containment ring
    c.strokeStyle = `rgba(54,226,255,${0.35 + 0.4 * charge})`; c.lineWidth = 2;
    c.setLineDash([4, 6]); c.lineDashOffset = -anim * 20;
    c.beginPath(); c.arc(cx, cy, coreR * 1.05, 0, TAU); c.stroke(); c.setLineDash([]);
    // heart
    const hg = c.createRadialGradient(cx - s * 0.3, cy - s * 0.4, s * 0.05, cx, cy, s * 1.3);
    hg.addColorStop(0, '#fff0f7');
    hg.addColorStop(0.35, `rgb(255,${Math.round(140 + 60 * ign)},${Math.round(200 + 30 * ign)})`);
    hg.addColorStop(1, charge > 0.01 ? '#c2185b' : '#5a1838');
    heartPath(cx, cy, s);
    c.fillStyle = hg; c.fill();
    c.strokeStyle = `rgba(255,220,240,${0.5 + 0.5 * beat})`; c.lineWidth = 2; c.stroke();
    // inner glint
    c.globalCompositeOperation = 'lighter';
    heartPath(cx, cy, s * 0.55);
    c.fillStyle = `rgba(255,255,255,${0.15 + 0.25 * beat})`; c.fill();
    c.globalCompositeOperation = 'source-over';
  }

  function drawParticles() {
    c.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      const a = Math.max(0, p.life / p.max);
      const x = p.kind === 'beam' ? cx + Math.cos(p.a) * p.r : p.x;
      const y = p.kind === 'beam' ? cy + Math.sin(p.a) * p.r : p.y;
      c.fillStyle = `rgba(${p.col},${a})`;
      const sz = p.size * (0.6 + 0.4 * a);
      c.fillRect(x - sz / 2, y - sz / 2, sz, sz);
    }
    for (const w of waves) {
      const a = w.life / w.max;
      c.strokeStyle = `rgba(${w.col},${a * 0.8})`; c.lineWidth = 2 + 8 * a;
      c.beginPath(); c.arc(cx, cy, w.r, 0, TAU); c.stroke();
    }
    c.globalCompositeOperation = 'source-over';
  }

  function drawOverlay() {
    const narrow = W < 560;
    // Luna watching from the corner
    const ls = narrow ? 1.3 : 1.9;
    const lx = narrow ? 34 : 70, ly = narrow ? 58 : H - 70;
    drawLuna(c, lx, ly, { t: anim, scale: ls, mood: lunaMood, face: 1, tilt: lunaMood === 'love' ? Math.sin(anim * 4) * 0.3 : 0 });
    if (phase === 'ignite' || phase === 'gone') {
      const a = Math.min(1, Math.max(0, (igniteT - 0.9) / 0.5));
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `900 ${narrow ? 22 : 40}px Orbitron, sans-serif`;
      c.fillStyle = `rgba(255,111,181,${a * 0.35})`;
      c.fillText('MEMORY CORE ONLINE', cx + 2, cy + coreR * 2.6 + 2);
      c.fillStyle = `rgba(255,240,248,${a})`;
      c.fillText('MEMORY CORE ONLINE', cx, cy + coreR * 2.6);
      if (a > 0.5) heart(c, cx, cy + coreR * 2.6 + (narrow ? 28 : 44), narrow ? 2 : 3, `rgba(255,111,181,${a})`);
    }
    if (flash > 0) { c.fillStyle = `rgba(${flashCol},${Math.min(0.45, flash * 0.45)})`; c.fillRect(0, 0, W, H); }
  }

  function render() {
    if (!W) return;
    drawBackground();
    let sx = 0, sy = 0;
    if (!reduced && shake > 0) { const m = shake * shake * 10; sx = fx.range(-m, m); sy = fx.range(-m, m); }
    c.setTransform(dpr, 0, 0, dpr, dpr * sx, dpr * sy);
    drawBeam();
    drawRings();
    drawCore();
    drawParticles();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawOverlay();
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (paused || ctx.isPaused()) return;
    update(dt);
    render();
  }
  raf = requestAnimationFrame(frame);

  return {
    destroy() {
      cancelAnimationFrame(raf); raf = 0;
      clearTimeout(completeTimer);
      ro.disconnect();
      cv.removeEventListener('pointerdown', onPointer);
      lockBtn.removeEventListener('pointerdown', onBtn);
      phase = 'gone';
    },
    pause() { paused = true; cancelAnimationFrame(raf); raf = 0; },
    resume() { if (!paused) return; paused = false; last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); },
    onKey(e) {
      if (e.key === 'Enter' && e.target instanceof Element && e.target.closest('button') && e.target !== lockBtn) return;
      if ((e.code === 'Space' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); tryLock(); }
    },
    hint() { return phase === 'play' ? L.hintFor(rings, locked, t, P) : null; },
    debugSolve() { if (phase === 'play') { locked = rings.length; renderRingList(); ignite(); } },
    _state: () => ({ t, locked, misses, phase, rings: rings.length, offset: L.activeIndex(rings, locked) >= 0 ? L.offset(rings[L.activeIndex(rings, locked)], t) : null, aligned: L.activeIndex(rings, locked) >= 0 && L.isAligned(rings[L.activeIndex(rings, locked)], t, P.windowDeg) }),
  };
}
