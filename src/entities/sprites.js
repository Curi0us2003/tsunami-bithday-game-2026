// Original character art, drawn procedurally so it stays crisp at any size.
//  LUNA  - the player: a glossy white hover-bot with a face screen, pink-tipped
//          ear antennas and side fins. Expressive LED eyes.
//  BOLT  - the companion: a small orange wheel-bot with an old-TV head that shows
//          a pixel face, stubby arms and a blinking antenna.
//  DRONE - ship security: a quad-rotor disc with a single searchlight lens.
// All functions draw centred on (x, y) at the character's body; shadows sit below.

const TAU = Math.PI * 2;

export function rr(c, x, y, w, h, r) {
  c.beginPath();
  c.moveTo(x + r, y);
  c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
  c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
  c.closePath();
}

export function heart(c, x, y, s, color) {
  c.save(); c.translate(x, y); c.scale(s, s);
  c.beginPath(); c.moveTo(0, 3);
  c.bezierCurveTo(-6, -2, -3, -7, 0, -3.5); c.bezierCurveTo(3, -7, 6, -2, 0, 3);
  c.fillStyle = color; c.fill(); c.restore();
}

/** Eye set used by Luna (LED) — mood: normal happy love sad surprised sleep angry think */
function lunaEyes(c, fx, t, mood, col, blinkSeed = 0) {
  const eye = '#7df9ff';
  c.fillStyle = eye;
  c.strokeStyle = eye;
  c.lineWidth = 1.8;
  c.lineCap = 'round';
  const blink = mood === 'normal' && ((t + blinkSeed) % 3.6) > 3.47;
  const L = -5 + fx, Rx = 5 + fx, y = -4.5;
  switch (mood) {
    case 'love': heart(c, L, y + 0.5, 0.72, col); heart(c, Rx, y + 0.5, 0.72, col); break;
    case 'happy':
      c.beginPath(); c.arc(L, y + 1.5, 2.6, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
      c.beginPath(); c.arc(Rx, y + 1.5, 2.6, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); break;
    case 'sad':
      c.beginPath(); c.moveTo(L - 2.5, y - 1.5); c.lineTo(L + 2.5, y + 0.5); c.stroke();
      c.beginPath(); c.moveTo(Rx + 2.5, y - 1.5); c.lineTo(Rx - 2.5, y + 0.5); c.stroke();
      rr(c, L - 1.5, y + 1, 3, 2.5, 1); c.fill(); rr(c, Rx - 1.5, y + 1, 3, 2.5, 1); c.fill(); break;
    case 'surprised':
      c.beginPath(); c.arc(L, y, 2.8, 0, TAU); c.arc(Rx, y, 2.8, 0, TAU); c.fill(); break;
    case 'sleep':
      c.fillRect(L - 2.5, y, 5, 1.4); c.fillRect(Rx - 2.5, y, 5, 1.4); break;
    case 'dizzy': // spiral eyes (after a kiss, or a faint)
      for (const ex of [L, Rx]) { c.beginPath(); for (let a = 0; a < 9; a += 0.4) c.lineTo(ex + Math.cos(a + t * 8) * a * 0.3, y + Math.sin(a + t * 8) * a * 0.3); c.stroke(); }
      break;
    case 'blush':
      c.beginPath(); c.arc(L, y + 1.5, 2.6, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
      c.beginPath(); c.arc(Rx, y + 1.5, 2.6, Math.PI * 1.1, Math.PI * 1.9); c.stroke();
      c.fillStyle = 'rgba(255,90,150,.55)'; c.beginPath(); c.ellipse(L - 2, y + 4.5, 2.4, 1.3, 0, 0, TAU); c.ellipse(Rx + 2, y + 4.5, 2.4, 1.3, 0, 0, TAU); c.fill(); break;
    case 'think':
      rr(c, L - 2.5, y - 2, 5, 3, 1.4); c.fill(); rr(c, Rx - 2.5, y - 3.5, 5, 5, 2); c.fill(); break;
    default:
      if (blink) { c.fillRect(L - 2.5, y, 5, 1.4); c.fillRect(Rx - 2.5, y, 5, 1.4); }
      else { rr(c, L - 2.5, y - 3, 5, 6, 2); c.fill(); rr(c, Rx - 2.5, y - 3, 5, 6, 2); c.fill(); }
  }
}

/** a striped party hat with a pom-pom, base centred at (x, y), tilted by `rot` */
export function partyHat(c, x, y, size, rot = 0, colors = ['#ff6fb5', '#ffd24a']) {
  c.save(); c.translate(x, y); c.rotate(rot);
  c.beginPath(); c.moveTo(-size * 0.5, 0); c.lineTo(0, -size * 1.25); c.lineTo(size * 0.5, 0); c.closePath();
  c.fillStyle = colors[0]; c.fill();
  c.save(); c.clip();
  c.fillStyle = colors[1];
  for (let k = 0; k < 4; k++) { c.beginPath(); c.moveTo(-size, -k * size * 0.34 - size * 0.06); c.lineTo(size, -k * size * 0.34 - size * 0.32); c.lineTo(size, -k * size * 0.34 - size * 0.18); c.lineTo(-size, -k * size * 0.34 + size * 0.08); c.fill(); }
  c.restore();
  c.strokeStyle = '#141428'; c.lineWidth = Math.max(1, size * 0.08); c.beginPath(); c.moveTo(-size * 0.5, 0); c.lineTo(0, -size * 1.25); c.lineTo(size * 0.5, 0); c.stroke();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(0, -size * 1.25, size * 0.2, 0, TAU); c.fill();
  c.restore();
}

/**
 * @param {CanvasRenderingContext2D} c
 * @param {object} o  { t, face=1, mood='normal', color='#ff6fb5', scale=1, tilt=0, hover=true, shadow=true, glow=false }
 */
export function drawLuna(c, x, y, o = {}) {
  const t = o.t || 0, face = o.face || 1, mood = o.mood || 'normal';
  const col = o.color || '#ff6fb5';
  const hov = o.hover === false ? 0 : Math.sin(t * 3) * 3;
  c.save();
  c.translate(x, y);
  c.scale(o.scale || 1, o.scale || 1);
  if (o.shadow !== false) {
    c.fillStyle = `rgba(0,0,0,${0.36 - hov * 0.03})`;
    c.beginPath(); c.ellipse(0, 18, 13 - hov * 0.5, 4.5, 0, 0, TAU); c.fill();
  }
  c.translate(0, -8 + hov);
  c.rotate((o.tilt || 0) * 0.35);
  // ear antennas
  const earWiggle = mood === 'happy' || mood === 'love' ? Math.sin(t * 12) * 2 : 0;
  for (const s of [-1, 1]) {
    c.strokeStyle = '#c9cde6'; c.lineWidth = 2.4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(s * 7, -12); c.quadraticCurveTo(s * 12, -22 + earWiggle * s, s * 15, -24 + earWiggle); c.stroke();
    c.fillStyle = col; c.beginPath(); c.arc(s * 15, -25 + earWiggle, 3.5, 0, TAU); c.fill();
  }
  // fins
  c.fillStyle = col; c.strokeStyle = '#141428'; c.lineWidth = 2;
  const fin = Math.sin(t * 6) * 0.15;
  c.beginPath(); c.ellipse(-17, 3, 4.5, 9, -0.35 - fin, 0, TAU); c.fill(); c.stroke();
  c.beginPath(); c.ellipse(17, 3, 4.5, 9, 0.35 + fin, 0, TAU); c.fill(); c.stroke();
  // glossy body
  const g = c.createRadialGradient(-6, -7, 2, 0, 0, 18);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#e6e9f6'); g.addColorStop(1, '#8f95b6');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, 16, 0, TAU); c.fill(); c.stroke();
  c.strokeStyle = col; c.lineWidth = 3;
  c.beginPath(); c.arc(0, 0, 12.5, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke();
  // chest light
  c.fillStyle = col; c.beginPath(); c.arc(0, 9, 1.8, 0, TAU); c.fill();
  // face screen
  const fx = face * 2;
  c.fillStyle = '#0a0d1f'; rr(c, -11 + fx, -10, 22, 12, 5); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1; c.stroke();
  lunaEyes(c, fx, t, mood, col, o.blinkSeed || 0);
  if (mood === 'sleep') {
    c.fillStyle = '#7df9ff'; c.font = '700 7px sans-serif';
    c.fillText('z', 13, -16 - (t * 6) % 6); c.fillText('z', 17, -22 - (t * 6) % 6);
  }
  c.fillStyle = 'rgba(255,255,255,.75)';
  c.beginPath(); c.ellipse(-7, -11, 3.5, 2, -0.6, 0, TAU); c.fill();
  if (o.hat) partyHat(c, 3, -14.5, 13, 0.25);
  c.restore();
}

/** Luna's thruster glow — draw with 'lighter' compositing for the best effect */
export function lunaThruster(c, x, y, o = {}) {
  const t = o.t || 0, moving = o.moving;
  const hov = Math.sin(t * 3) * 3;
  const r = (moving ? 13 : 9) + Math.sin(t * 30) * 1.5;
  const g = c.createRadialGradient(x, y + 9 + hov, 0, x, y + 9 + hov, r);
  g.addColorStop(0, 'rgba(255,200,230,0.9)'); g.addColorStop(0.4, 'rgba(255,111,181,0.5)'); g.addColorStop(1, 'rgba(255,111,181,0)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y + 9 + hov, r, 0, TAU); c.fill();
}

/** Bolt's pixel-face moods: normal happy love sad surprised think worried */
function boltFace(c, t, mood) {
  const px = (x, y, w = 2, h = 2) => c.fillRect(x, y, w, h);
  c.fillStyle = '#39ff88';
  const blink = mood === 'normal' && (t % 4.2) > 4.05;
  switch (mood) {
    case 'love': heart(c, -5, -25, 0.7, '#ff6fb5'); heart(c, 5, -25, 0.7, '#ff6fb5'); break;
    case 'happy': px(-8, -26, 4, 1.6); px(-9, -27.6); px(-5, -27.6); px(4, -26, 4, 1.6); px(3, -27.6); px(7, -27.6); px(-5, -21, 10, 1.6); px(-6, -22.6); px(4, -22.6); break;
    case 'sad': px(-7, -27, 3, 3); px(4, -27, 3, 3); px(-4, -20, 8, 1.6); px(-5, -19); px(4, -19); break;
    case 'surprised': px(-8, -28, 4, 4); px(4, -28, 4, 4); px(-2, -22, 4, 4); break;
    case 'think': px(-7, -26, 3, 2); px(4, -28, 3, 4); px(-3, -21, 6, 1.6); px(9, -30, 1.5, 1.5); break;
    case 'worried': px(-7, -27, 3, 3); px(4, -27, 3, 3); px(-4, -21, 2, 1.6); px(-2, -20, 2, 1.6); px(0, -21, 2, 1.6); px(2, -20, 2, 1.6); break;
    case 'sleep': px(-8, -26, 4, 1.2); px(4, -26, 4, 1.2); px(-2, -21, 4, 1.2); break;
    case 'dizzy': px(-8, -29); px(-5, -26); px(-8, -26); px(-5, -29); px(-6.5, -27.5); px(4, -29); px(7, -26); px(4, -26); px(7, -29); px(5.5, -27.5); px(-3, -21, 6, 1.6); break;
    case 'blush': heart(c, -5, -25, 0.55, '#ff6fb5'); heart(c, 5, -25, 0.55, '#ff6fb5'); c.fillStyle = 'rgba(255,90,150,.7)'; px(-10, -21, 3, 1.6); px(7, -21, 3, 1.6); break;
    default:
      if (blink) { px(-7, -26, 3, 1); px(4, -26, 3, 1); }
      else { px(-7, -28, 3, 4); px(4, -28, 3, 4); }
      px(-5, -21, 10, 1.5); px(-6, -22); px(4.5, -22);
  }
}

/**
 * @param {object} o { t, face=1, mood='normal', moving=false, scale=1, wave=false, shadow=true }
 */
export function drawBolt(c, x, y, o = {}) {
  const t = o.t || 0, mood = o.mood || 'normal';
  c.save(); c.translate(x, y); c.scale((o.scale || 1) * (o.face || 1), o.scale || 1);
  if (o.shadow !== false) { c.fillStyle = 'rgba(0,0,0,.38)'; c.beginPath(); c.ellipse(0, 22, 16, 5, 0, 0, TAU); c.fill(); }
  const bounce = o.moving ? Math.abs(Math.sin(t * 14)) * 1.6 : Math.abs(Math.sin(t * 2.5)) * 1.2;
  const jump = mood === 'happy' || mood === 'love' ? Math.abs(Math.sin(t * 8)) * 4 : 0;
  c.lineWidth = 2; c.strokeStyle = '#141428';
  // wheel with spokes
  c.fillStyle = '#1c1d26'; rr(c, -10, 10, 20, 12, 5); c.fill(); c.stroke();
  c.save(); c.translate(0, 16); c.rotate(o.moving ? t * 12 : 0);
  c.strokeStyle = '#6b7088'; c.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a) * 4, Math.sin(a) * 4); c.stroke(); }
  c.restore();
  c.translate(0, -bounce - jump);
  // arms
  const wave = o.wave || mood === 'love' || mood === 'happy';
  const armR = wave ? -7 + Math.sin(t * 12) * 5 : 8 + Math.sin(t * 3) * 1;
  const armL = mood === 'sad' ? 11 : 8 + Math.sin(t * 3 + 1) * 2;
  c.strokeStyle = '#8a90a8'; c.lineWidth = 3; c.lineCap = 'round';
  // o.point = world angle to point at (e.g. a mission console) — the right arm reaches out
  let hx = 20, hy = armR;
  if (o.point != null) {
    const a = (o.face || 1) === 1 ? o.point : Math.PI - o.point;
    hx = 14 + Math.cos(a) * 15; hy = 2 + Math.sin(a) * 15;
  }
  c.beginPath(); c.moveTo(-14, 2); c.lineTo(-20, armL); c.moveTo(14, 2); c.lineTo(hx, hy); c.stroke();
  c.fillStyle = '#c9cde0'; c.beginPath(); c.arc(-20, armL + 1, 3, 0, TAU); c.arc(hx, hy + 1, 3, 0, TAU); c.fill();
  // body
  c.strokeStyle = '#141428'; c.lineWidth = 2;
  const g = c.createLinearGradient(-14, -6, 14, 14);
  g.addColorStop(0, '#ffc06b'); g.addColorStop(0.5, '#e08a2e'); g.addColorStop(1, '#8f4f17');
  c.fillStyle = g; rr(c, -14, -6, 28, 20, 4); c.fill(); c.stroke();
  c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-10, 6, 20, 4);
  c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(-12, -4, 24, 2);
  c.fillStyle = Math.sin(t * 4) > 0 ? '#ff4757' : '#7a2a33'; c.beginPath(); c.arc(-7, 0, 2, 0, TAU); c.fill();
  c.fillStyle = '#2ed573'; c.beginPath(); c.arc(-1, 0, 2, 0, TAU); c.fill();
  c.fillStyle = '#3a2a14'; c.fillRect(4, -2, 7, 4);
  // neck + CRT head
  c.fillStyle = '#6b7088'; c.fillRect(-3, -12, 6, 7);
  const tiltHead = mood === 'think' ? 0.15 : mood === 'sad' ? -0.08 : 0;
  c.save(); c.translate(0, -12); c.rotate(tiltHead); c.translate(0, 12);
  const hg = c.createLinearGradient(0, -36, 0, -12);
  hg.addColorStop(0, '#e4e7f2'); hg.addColorStop(1, '#9aa0b8');
  c.fillStyle = hg; rr(c, -15, -36, 30, 24, 6); c.fill(); c.stroke();
  c.fillStyle = '#082414'; rr(c, -11, -32, 22, 16, 4); c.fill();
  boltFace(c, t, mood);
  c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(-10, -31, 20, 3);
  for (let i = -31; i < -17; i += 2) { c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(-10, i, 20, 0.7); }
  // antenna
  c.strokeStyle = '#8a90a8'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(9, -36); c.lineTo(12, -46); c.stroke();
  c.fillStyle = Math.sin(t * 5) > 0 ? '#ff4757' : '#ffd93d';
  c.beginPath(); c.arc(12, -47, 2.5, 0, TAU); c.fill();
  if (o.hat) partyHat(c, -4, -35.5, 14, -0.22, ['#36e2ff', '#ff6fb5']);
  c.restore();
  c.restore();
}

/** @param {object} o { t, dir (radians), mode: 'patrol'|'alert'|'chase', spin } */
export function drawDrone(c, x, y, o = {}) {
  const t = o.t || 0, mode = o.mode || 'patrol';
  const col = mode === 'chase' ? '#ff2340' : mode === 'alert' ? '#ff9f1a' : '#ffd23f';
  c.save(); c.translate(x, y);
  c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(4, 26, 16, 5, 0, 0, TAU); c.fill();
  c.translate(0, -6 + Math.sin(t * 4 + (o.spin || 0)) * 2);
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + i * Math.PI / 2, rx = Math.cos(a) * 19, ry = Math.sin(a) * 19;
    c.strokeStyle = '#3c4152'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(rx, ry); c.stroke();
    c.fillStyle = 'rgba(200,210,230,.18)'; c.beginPath(); c.arc(rx, ry, 8, 0, TAU); c.fill();
    c.strokeStyle = 'rgba(230,235,250,.6)'; c.lineWidth = 1.5;
    const sa = t * 40 + i;
    c.beginPath(); c.moveTo(rx - Math.cos(sa) * 8, ry - Math.sin(sa) * 8); c.lineTo(rx + Math.cos(sa) * 8, ry + Math.sin(sa) * 8); c.stroke();
  }
  const g = c.createRadialGradient(-5, -5, 2, 0, 0, 16);
  g.addColorStop(0, '#7a8096'); g.addColorStop(1, '#1d2029');
  c.fillStyle = g; c.strokeStyle = '#0b0c14'; c.lineWidth = 2.5;
  c.beginPath(); c.arc(0, 0, 14, 0, TAU); c.fill(); c.stroke();
  c.fillStyle = '#e0b228'; c.fillRect(-9, 7, 18, 3);
  const dir = o.dir || 0, lx = Math.cos(dir) * 5, ly = Math.sin(dir) * 5;
  c.fillStyle = '#0b0c14'; c.beginPath(); c.arc(lx, ly, 7, 0, TAU); c.fill();
  c.fillStyle = col; c.beginPath(); c.arc(lx, ly, 4.5, 0, TAU); c.fill();
  c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(lx - 1.5, ly - 1.5, 1.3, 0, TAU); c.fill();
  c.restore();
}

