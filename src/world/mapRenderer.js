// Pre-renders the static ship (hull, walls, floors, props, decals) once into an
// offscreen canvas. Animated things (doors, consoles, lights, characters) are drawn per frame.
import * as SHIP from './shipMap.js';
import { rr } from '../entities/sprites.js';
import { makeRng } from '../core/rng.js';

const TAU = Math.PI * 2;

/** `layout` = { ROOMS, HALLS, WALK, PROPS, WORLD, decor? } (defaults to the story ship). */
export function buildMapLayer(res = 1, layout = SHIP) {
  const { ROOMS, HALLS, WALK, PROPS, WORLD } = layout;
  const c = document.createElement('canvas');
  c.width = Math.ceil(WORLD.w * res); c.height = Math.ceil(WORLD.h * res);
  const g = c.getContext('2d');
  g.scale(res, res);
  const rand = makeRng(layout.seed || 20261214).next;
  const blinkers = [];

  // ---- hull layers -------------------------------------------------
  g.fillStyle = '#05070e';
  for (const r of WALK) { rr(g, r.x - 22, r.y - 58, r.w + 44, r.h + 80, 22); g.fill(); }
  for (const r of WALK) {
    const gr = g.createLinearGradient(0, r.y - 54, 0, r.y + r.h + 18);
    gr.addColorStop(0, '#a3abc9'); gr.addColorStop(0.45, '#5f6687'); gr.addColorStop(1, '#383c55');
    g.fillStyle = gr; rr(g, r.x - 17, r.y - 54, r.w + 34, r.h + 71, 17); g.fill();
  }
  g.fillStyle = '#10132a';
  for (const r of WALK) { rr(g, r.x - 9, r.y - 46, r.w + 18, r.h + 55, 10); g.fill(); }

  // ---- back walls ---------------------------------------------------
  for (const r of WALK) {
    const y0 = r.y - 38;
    const gr = g.createLinearGradient(0, y0, 0, r.y);
    gr.addColorStop(0, '#6b739b'); gr.addColorStop(0.65, '#454b70'); gr.addColorStop(1, '#2a2e49');
    g.fillStyle = gr; g.fillRect(r.x, y0, r.w, 38);
    g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(r.x, y0, r.w, 3);
    for (let x = r.x + 44; x < r.x + r.w - 8; x += 62) {
      g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y0 + 3, 2, 35);
      g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x + 2, y0 + 3, 1, 35);
    }
    g.fillStyle = '#7b829f'; g.fillRect(r.x, y0 + 8, r.w, 5);
    g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(r.x, y0 + 8, r.w, 1);
    g.fillStyle = '#565c7c'; g.fillRect(r.x, y0 + 15, r.w, 3);
    for (let x = r.x + 20; x < r.x + r.w - 40; x += 140 + rand() * 90) {
      g.fillStyle = '#181b31'; rr(g, x, y0 + 21, 30, 12, 2); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1;
      for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x + 3, y0 + 23.5 + i * 2.5); g.lineTo(x + 27, y0 + 23.5 + i * 2.5); g.stroke(); }
    }
  }
  // windows into space
  for (const r of ROOMS) if (r.window) {
    const wx = r.x + 50, ww = r.w - 100, wy = r.y - 34;
    g.fillStyle = '#01020a'; rr(g, wx, wy, ww, 28, 5); g.fill();
    for (let i = 0; i < ww / 6; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + rand() * 0.7})`; g.fillRect(wx + 4 + rand() * (ww - 8), wy + 3 + rand() * 22, 1.4, 1.4); }
    const px = wx + ww * (0.2 + rand() * 0.6);
    const pg = g.createRadialGradient(px, wy + 34, 2, px, wy + 34, 46);
    pg.addColorStop(0, '#9fd8ff'); pg.addColorStop(0.45, '#3a5bd1'); pg.addColorStop(1, 'rgba(20,30,90,0)');
    g.fillStyle = pg; g.save(); rr(g, wx, wy, ww, 28, 5); g.clip(); g.fillRect(wx, wy, ww, 28); g.restore();
    g.strokeStyle = '#a3abc9'; g.lineWidth = 2; rr(g, wx, wy, ww, 28, 5); g.stroke();
    for (let x = wx + 80; x < wx + ww - 20; x += 80) { g.fillStyle = '#8c94b3'; g.fillRect(x, wy, 3, 28); }
  }

  // ---- hall floors: grating + hazard edges ----------------------------
  for (const h of HALLS) {
    g.fillStyle = '#23273b'; g.fillRect(h.x, h.y, h.w, h.h);
    g.save(); g.beginPath(); g.rect(h.x, h.y, h.w, h.h); g.clip();
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 2;
    for (let i = -h.h; i < h.w + h.h; i += 8) { g.beginPath(); g.moveTo(h.x + i, h.y); g.lineTo(h.x + i + h.h, h.y + h.h); g.stroke(); }
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1;
    for (let i = -h.h; i < h.w + h.h; i += 8) { g.beginPath(); g.moveTo(h.x + i + 1, h.y); g.lineTo(h.x + i + 1 + h.h, h.y + h.h); g.stroke(); }
    const horiz = h.w > h.h;
    const stripe = (x, y, w, hh) => {
      g.save(); g.beginPath(); g.rect(x, y, w, hh); g.clip();
      g.fillStyle = '#161616'; g.fillRect(x, y, w, hh);
      g.fillStyle = '#d9a823';
      const L = Math.max(w, hh);
      for (let i = -20; i < L + 20; i += 14) {
        g.beginPath();
        if (horiz) { g.moveTo(x + i, y); g.lineTo(x + i + 7, y); g.lineTo(x + i - 3, y + hh); g.lineTo(x + i - 10, y + hh); }
        else { g.moveTo(x, y + i); g.lineTo(x, y + i + 7); g.lineTo(x + w, y + i - 3); g.lineTo(x + w, y + i - 10); }
        g.fill();
      }
      g.restore();
    };
    if (horiz) { stripe(h.x, h.y, h.w, 6); stripe(h.x, h.y + h.h - 6, h.w, 6); }
    else { stripe(h.x, h.y, 6, h.h); stripe(h.x + h.w - 6, h.y, 6, h.h); }
    // floor guide lights
    for (let t = 30; t < (horiz ? h.w : h.h) - 20; t += 46) {
      g.fillStyle = 'rgba(80,200,255,.35)';
      if (horiz) g.fillRect(h.x + t, h.y + h.h / 2 - 1, 10, 2); else g.fillRect(h.x + h.w / 2 - 1, h.y + t, 2, 10);
    }
    g.restore();
  }

  // ---- room floors: metal plates -----------------------------------
  for (const r of ROOMS) {
    g.fillStyle = r.base; g.fillRect(r.x, r.y, r.w, r.h);
    g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
    const P = 48;
    for (let x = r.x; x < r.x + r.w; x += P) for (let y = r.y; y < r.y + r.h; y += P) {
      if (((x - r.x) / P + (y - r.y) / P) % 2 === 0) { g.fillStyle = r.tile; g.fillRect(x, y, P, P); }
      g.fillStyle = `rgba(255,255,255,${rand() * 0.04})`; g.fillRect(x, y, P, P);
      g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x, y, P, 1.5); g.fillRect(x, y, 1.5, P);
      g.fillStyle = 'rgba(0,0,0,.33)'; g.fillRect(x, y + P - 2, P, 2); g.fillRect(x + P - 2, y, 2, P);
      g.fillStyle = 'rgba(0,0,0,.4)';
      for (const [ox, oy] of [[6, 6], [P - 8, 6], [6, P - 8], [P - 8, P - 8]]) { g.beginPath(); g.arc(x + ox, y + oy, 1.6, 0, TAU); g.fill(); }
      if (rand() < 0.07) {
        g.fillStyle = 'rgba(255,255,255,.05)';
        for (let i = 6; i < P - 6; i += 7) for (let j = 6; j < P - 6; j += 7) g.fillRect(x + i + ((j / 7) % 2) * 3, y + j, 3, 1.2);
      }
    }
    for (let i = 0; i < 9; i++) {
      const gx = r.x + rand() * r.w, gy = r.y + rand() * r.h, grr = 24 + rand() * 50;
      const gg = g.createRadialGradient(gx, gy, 0, gx, gy, grr);
      gg.addColorStop(0, 'rgba(0,0,0,.17)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gg; g.fillRect(gx - grr, gy - grr, grr * 2, grr * 2);
    }
    // cable runs along the floor edge
    g.strokeStyle = 'rgba(10,12,20,.55)'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(r.x + 14, r.y + r.h - 12);
    for (let x = r.x + 14; x < r.x + r.w - 14; x += 40) g.quadraticCurveTo(x + 20, r.y + r.h - 8 - rand() * 6, x + 40, r.y + r.h - 12);
    g.stroke();
    g.font = '800 26px Orbitron, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,255,255,.065)';
    g.fillText(r.name.toUpperCase(), r.x + r.w / 2, r.y + r.h - 34);
    g.restore();
  }

  // ambient occlusion
  for (const r of WALK) {
    const ao = g.createLinearGradient(0, r.y, 0, r.y + 32);
    ao.addColorStop(0, 'rgba(0,0,0,.55)'); ao.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = ao; g.fillRect(r.x, r.y, r.w, 32);
  }
  for (const r of ROOMS) for (const [x0, dir] of [[r.x, 1], [r.x + r.w, -1]]) {
    const ao = g.createLinearGradient(x0, 0, x0 + dir * 18, 0);
    ao.addColorStop(0, 'rgba(0,0,0,.36)'); ao.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = ao; g.fillRect(dir > 0 ? x0 : x0 - 18, r.y, 18, r.h);
  }

  // decor (non-solid)
  (layout.decor || decor)(g, rand);
  for (const p of PROPS) drawProp(g, p, rand, blinkers);
  return { canvas: c, w: WORLD.w, h: WORLD.h, blinkers };
}

function decor(g, rand) {
  // Luna's charging pod in the Medical Bay
  g.save();
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(295, 712, 40, 14, 0, 0, TAU); g.fill();
  g.fillStyle = '#39405e'; g.beginPath(); g.ellipse(290, 705, 38, 14, 0, 0, TAU); g.fill();
  g.strokeStyle = '#8c94b3'; g.lineWidth = 2; g.stroke();
  g.strokeStyle = 'rgba(54,226,255,.6)'; g.lineWidth = 2; g.beginPath(); g.ellipse(290, 705, 28, 9, 0, 0, TAU); g.stroke();
  g.restore();
  // medbay scanner rings + red cross decal
  g.strokeStyle = 'rgba(54,226,255,.35)'; g.lineWidth = 2;
  for (const r of [22, 30]) { g.beginPath(); g.arc(470, 760, r, 0, TAU); g.stroke(); }
  g.fillStyle = 'rgba(255,77,106,.16)'; g.fillRect(250, 640, 40, 12); g.fillRect(264, 626, 12, 40);
  // command: radial floor pattern around the holo-table
  g.strokeStyle = 'rgba(54,226,255,.12)'; g.lineWidth = 2;
  for (const r of [78, 100, 124]) { g.beginPath(); g.arc(1150, 760, r, 0, TAU); g.stroke(); }
  // memory core: conduits towards the core
  g.strokeStyle = 'rgba(255,111,181,.18)'; g.lineWidth = 6;
  for (const [x, y] of [[965, 1300], [1335, 1300], [965, 1580], [1335, 1580], [1150, 1600]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(1150, 1440); g.stroke(); }
  g.strokeStyle = 'rgba(255,111,181,.12)'; g.lineWidth = 2;
  for (const r of [110, 140, 175]) { g.beginPath(); g.arc(1150, 1440, r, 0, TAU); g.stroke(); }
  // airlock hazard floor + hatch
  g.save(); g.beginPath(); g.rect(2380, 1300, 240, 200); g.clip();
  g.fillStyle = 'rgba(217,168,35,.13)';
  for (let i = -200; i < 440; i += 28) { g.beginPath(); g.moveTo(2380 + i, 1300); g.lineTo(2394 + i, 1300); g.lineTo(2394 + i - 200, 1500); g.lineTo(2380 + i - 200, 1500); g.fill(); }
  g.restore();
  g.fillStyle = '#20232f'; rr(g, 2604, 1350, 16, 100, 4); g.fill();
  g.strokeStyle = '#ff9a2e'; g.lineWidth = 2; g.stroke();
  // engineering pipes on floor
  g.strokeStyle = '#5c4636'; g.lineWidth = 10; g.lineCap = 'round';
  g.beginPath(); g.moveTo(340, 1470); g.lineTo(390, 1470); g.lineTo(390, 1560); g.lineTo(440, 1560); g.stroke();
  g.strokeStyle = 'rgba(255,200,140,.18)'; g.lineWidth = 2; g.stroke();
  g.lineCap = 'butt';
  // navigation: star chart grid on the floor
  g.strokeStyle = 'rgba(120,255,220,.1)'; g.lineWidth = 1;
  for (let a = 0; a < 12; a++) { g.beginPath(); g.moveTo(1920, 1420); g.lineTo(1920 + Math.cos(a / 12 * TAU) * 130, 1420 + Math.sin(a / 12 * TAU) * 110); g.stroke(); }
  // observation: soft rug
  g.fillStyle = 'rgba(255,111,181,.07)'; rr(g, 1020, 170, 260, 150, 20); g.fill();
}

export function drawProp(g, p, rand, blinkers) {
  g.save();
  g.fillStyle = 'rgba(0,0,0,.42)';
  if (p.k === 'rug') { /* flat on the floor: no shadow */ }
  else if (p.w) { rr(g, p.x + 5, p.y + 8, p.w, p.h, 6); g.fill(); }
  else { g.beginPath(); g.ellipse(p.x + 5, p.y + 8, p.r, p.r, 0, 0, TAU); g.fill(); }
  g.lineWidth = 2; g.strokeStyle = '#0a0b15';
  switch (p.k) {
    case 'bed': {
      g.fillStyle = '#8fa3b8'; rr(g, p.x, p.y, p.w, p.h, 6); g.fill(); g.stroke();
      g.fillStyle = '#e8f0ff'; rr(g, p.x + 4, p.y + 4, p.w - 8, p.h - 8, 4); g.fill();
      g.fillStyle = '#fff'; rr(g, p.x + 6, p.y + 8, 18, p.h - 16, 4); g.fill();
      g.fillStyle = '#6aa6d8'; g.fillRect(p.x + p.w * 0.42, p.y + 4, p.w * 0.54, p.h - 8);
      blinkers.push({ x: p.x + p.w - 6, y: p.y + 6, rgb: '80,255,160', rate: 2, ph: rand() * 6, size: 2 });
      break;
    }
    case 'cabinet': {
      g.fillStyle = '#c9d2e6'; rr(g, p.x, p.y, p.w, p.h, 4); g.fill(); g.stroke();
      g.fillStyle = '#ff4d6a'; g.fillRect(p.x + p.w / 2 - 2, p.y + 10, 4, 14); g.fillRect(p.x + p.w / 2 - 7, p.y + 15, 14, 4);
      g.strokeStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.moveTo(p.x + p.w / 2, p.y + 32); g.lineTo(p.x + p.w / 2, p.y + p.h - 4); g.stroke();
      break;
    }
    case 'console': {
      const gr = g.createLinearGradient(0, p.y, 0, p.y + p.h);
      gr.addColorStop(0, '#5d6685'); gr.addColorStop(1, '#2c3149');
      g.fillStyle = gr; rr(g, p.x, p.y, p.w, p.h, 5); g.fill(); g.stroke();
      g.fillStyle = '#071826'; rr(g, p.x + 6, p.y + 5, p.w - 12, p.h - 14, 3); g.fill();
      for (let i = 0; i < (p.w - 20) / 6; i++) { g.fillStyle = `rgba(80,200,255,${0.3 + rand() * 0.5})`; const bh = 2 + rand() * (p.h - 20); g.fillRect(p.x + 10 + i * 6, p.y + p.h - 11 - bh, 3, bh); }
      for (let i = 0; i < 3; i++) blinkers.push({ x: p.x + 10 + i * 8, y: p.y + p.h - 5, rgb: ['255,80,80', '80,255,140', '255,210,80'][i], rate: 1 + rand() * 3, ph: rand() * 6, size: 2.4 });
      break;
    }
    case 'holotable': {
      g.fillStyle = '#3a4260'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#0a1726'; g.beginPath(); g.arc(p.x, p.y, p.r - 9, 0, TAU); g.fill();
      g.strokeStyle = '#8c94b3'; g.lineWidth = 3; g.beginPath(); g.arc(p.x, p.y, p.r - 4, 0, TAU); g.stroke();
      break;
    }
    case 'bench': {
      g.fillStyle = '#4a5275'; rr(g, p.x, p.y, p.w, p.h, 8); g.fill(); g.stroke();
      g.fillStyle = '#c23b6f'; rr(g, p.x + 4, p.y + 4, p.w - 8, p.h - 12, 6); g.fill();
      break;
    }
    case 'telescope': {
      g.fillStyle = '#3c4258'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); g.stroke();
      g.translate(p.x, p.y); g.rotate(-2.4);
      const gr = g.createLinearGradient(0, -8, 0, 8); gr.addColorStop(0, '#e8ecf6'); gr.addColorStop(1, '#8a93ad');
      g.fillStyle = gr; rr(g, -8, -8, 48, 16, 6); g.fill(); g.stroke();
      g.fillStyle = '#1b2350'; g.beginPath(); g.arc(40, 0, 7, 0, TAU); g.fill();
      break;
    }
    case 'rack': {
      g.fillStyle = '#1c1f33'; rr(g, p.x, p.y, p.w, p.h, 3); g.fill(); g.stroke();
      for (let x = p.x + 6; x < p.x + p.w - 6; x += 9) {
        g.fillStyle = '#2c3150'; g.fillRect(x, p.y + 4, 7, p.h - 8);
        blinkers.push({ x: x + 3.5, y: p.y + 7 + rand() * (p.h - 14), rgb: rand() < 0.5 ? '80,200,255' : '80,255,160', rate: 2 + rand() * 5, ph: rand() * 6, size: 1.6 });
      }
      break;
    }
    case 'dish': {
      g.fillStyle = '#8a90b0'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#c8cce6'; g.beginPath(); g.arc(p.x, p.y, p.r * 0.66, 0, TAU); g.fill(); g.stroke();
      g.strokeStyle = '#5a6078'; g.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + 0.5; g.beginPath(); g.moveTo(p.x + Math.cos(a) * p.r * 0.6, p.y + Math.sin(a) * p.r * 0.6); g.lineTo(p.x, p.y); g.stroke(); }
      blinkers.push({ x: p.x, y: p.y, rgb: '255,90,90', rate: 3, ph: 0, size: 3 });
      break;
    }
    case 'core': {
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.save(); g.translate(p.x, p.y); g.rotate(a); g.fillStyle = '#4b4f6a'; g.fillRect(p.r - 8, -7, 30, 14); g.fillStyle = '#ff6fb5'; g.fillRect(p.r + 14, -3, 6, 6); g.restore(); }
      const gr = g.createRadialGradient(p.x - 25, p.y - 25, 6, p.x, p.y, p.r);
      gr.addColorStop(0, '#c4cbe0'); gr.addColorStop(1, '#3c4060');
      g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#0d0a18'; g.beginPath(); g.arc(p.x, p.y, p.r * 0.64, 0, TAU); g.fill();
      g.strokeStyle = '#d9a823'; g.lineWidth = 4; g.setLineDash([10, 8]);
      g.beginPath(); g.arc(p.x, p.y, p.r * 0.82, 0, TAU); g.stroke(); g.setLineDash([]);
      break;
    }
    case 'generator': {
      const gr = g.createLinearGradient(0, p.y, 0, p.y + p.h);
      gr.addColorStop(0, '#bfc5dc'); gr.addColorStop(0.5, '#7d839f'); gr.addColorStop(1, '#474c6a');
      g.fillStyle = gr; rr(g, p.x, p.y, p.w, p.h, 14); g.fill(); g.stroke();
      g.fillStyle = '#ff8a3d'; rr(g, p.x + p.w - 16, p.y + 6, 12, p.h - 12, 5); g.fill();
      g.strokeStyle = 'rgba(20,20,40,.4)'; g.lineWidth = 2;
      for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(p.x + i * 22, p.y + 4); g.lineTo(p.x + i * 22, p.y + p.h - 4); g.stroke(); }
      blinkers.push({ x: p.x + p.w - 10, y: p.y + p.h / 2, rgb: '255,170,80', rate: 4, ph: rand() * 6, size: 3.5 });
      break;
    }
    case 'startable': {
      g.fillStyle = '#2f3a52'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#04121a'; g.beginPath(); g.arc(p.x, p.y, p.r - 7, 0, TAU); g.fill();
      for (let i = 0; i < 40; i++) { const a = rand() * TAU, d = rand() * (p.r - 10); g.fillStyle = `rgba(160,255,230,${0.3 + rand() * 0.6})`; g.fillRect(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, 1.5, 1.5); }
      g.strokeStyle = 'rgba(120,255,220,.4)'; g.lineWidth = 1; g.beginPath(); g.arc(p.x, p.y, p.r - 16, 0, TAU); g.stroke();
      break;
    }
    case 'crate': {
      const gr = g.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
      gr.addColorStop(0, '#8b97ab'); gr.addColorStop(1, '#4b5568');
      g.fillStyle = gr; rr(g, p.x, p.y, p.w, p.h, 4); g.fill(); g.stroke();
      g.fillStyle = '#e0b228'; g.fillRect(p.x + 4, p.y + p.h / 2 - 4, p.w - 8, 8);
      break;
    }
    // ---- Carefree Ship furniture ----
    case 'arcade': {
      const gr = g.createLinearGradient(p.x, 0, p.x + p.w, 0);
      gr.addColorStop(0, p.color || '#7b3fd1'); gr.addColorStop(1, '#2a1650');
      g.fillStyle = gr; rr(g, p.x, p.y, p.w, p.h, 6); g.fill(); g.stroke();
      g.fillStyle = '#05060d'; rr(g, p.x + 7, p.y + 6, p.w - 14, p.h * 0.42, 3); g.fill();
      g.fillStyle = 'rgba(54,226,255,.5)'; g.fillRect(p.x + 10, p.y + 9, p.w - 20, 2);
      g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(p.x + p.w * 0.3, p.y + p.h * 0.66, 4, 0, TAU); g.fill();
      g.fillStyle = '#ff4d6a'; g.beginPath(); g.arc(p.x + p.w * 0.62, p.y + p.h * 0.66, 3.4, 0, TAU); g.fill();
      g.fillStyle = '#36e2ff'; g.beginPath(); g.arc(p.x + p.w * 0.76, p.y + p.h * 0.62, 3.4, 0, TAU); g.fill();
      for (let i = 0; i < 4; i++) blinkers.push({ x: p.x + 8 + i * ((p.w - 16) / 3), y: p.y + p.h - 4, rgb: ['255,80,200', '80,200,255', '255,210,80', '120,255,160'][i], rate: 3 + i, ph: rand() * 6, size: 2.2 });
      break;
    }
    case 'plant': {
      g.fillStyle = '#6b4a3a'; rr(g, p.x - p.r * 0.7, p.y - p.r * 0.2, p.r * 1.4, p.r * 0.9, 4); g.fill(); g.stroke();
      for (let i = 0; i < 7; i++) {
        const a = -Math.PI / 2 + (i - 3) * 0.42, L = p.r * (0.9 + rand() * 0.5);
        g.fillStyle = i % 2 ? '#3fbf7a' : '#2e9a62';
        g.beginPath(); g.ellipse(p.x + Math.cos(a) * L * 0.6, p.y - p.r * 0.2 + Math.sin(a) * L * 0.6, L * 0.55, L * 0.2, a, 0, TAU); g.fill();
      }
      if (p.flower) { g.fillStyle = '#ff6fb5'; g.beginPath(); g.arc(p.x, p.y - p.r * 1.05, 4, 0, TAU); g.fill(); }
      break;
    }
    case 'sofa': {
      g.fillStyle = p.color || '#a8457a'; rr(g, p.x, p.y, p.w, p.h, 12); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.14)'; rr(g, p.x + 8, p.y + 6, p.w - 16, p.h * 0.42, 8); g.fill();
      g.fillStyle = 'rgba(0,0,0,.18)';
      for (let x = p.x + p.w / 3; x < p.x + p.w - 10; x += p.w / 3) g.fillRect(x, p.y + p.h * 0.5, 2, p.h * 0.4);
      g.fillStyle = '#ffd24a'; rr(g, p.x + 10, p.y + p.h * 0.5, 16, 12, 4); g.fill();
      break;
    }
    case 'vending': {
      g.fillStyle = '#c9d2e6'; rr(g, p.x, p.y, p.w, p.h, 5); g.fill(); g.stroke();
      g.fillStyle = '#0b1424'; rr(g, p.x + 5, p.y + 5, p.w * 0.62, p.h - 18, 3); g.fill();
      for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) { g.fillStyle = ['#ff6fb5', '#ffd24a', '#36e2ff', '#46f0a0'][(r + k) % 4]; g.fillRect(p.x + 9 + k * 9, p.y + 9 + r * 11, 6, 7); }
      g.fillStyle = '#36e2ff'; g.fillRect(p.x + p.w * 0.72, p.y + 10, p.w * 0.2, 6);
      blinkers.push({ x: p.x + p.w * 0.82, y: p.y + 24, rgb: '80,255,140', rate: 2, ph: 0, size: 2.5 });
      break;
    }
    case 'reactor': {
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.save(); g.translate(p.x, p.y); g.rotate(a); g.fillStyle = '#56607d'; g.fillRect(p.r - 6, -8, 24, 16); g.restore(); }
      const gr = g.createRadialGradient(p.x - 18, p.y - 18, 4, p.x, p.y, p.r);
      gr.addColorStop(0, '#d0d8ea'); gr.addColorStop(1, '#4a5372');
      g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#0a1a14'; g.beginPath(); g.arc(p.x, p.y, p.r * 0.6, 0, TAU); g.fill();
      g.strokeStyle = '#d9a823'; g.lineWidth = 3; g.setLineDash([8, 6]); g.beginPath(); g.arc(p.x, p.y, p.r * 0.8, 0, TAU); g.stroke(); g.setLineDash([]);
      break;
    }
    case 'jukebox': {
      const gr = g.createLinearGradient(0, p.y, 0, p.y + p.h);
      gr.addColorStop(0, '#ff9a2e'); gr.addColorStop(1, '#a23a7a');
      g.fillStyle = gr; rr(g, p.x, p.y, p.w, p.h, 16); g.fill(); g.stroke();
      g.fillStyle = '#1a0a1e'; rr(g, p.x + 8, p.y + 10, p.w - 16, p.h * 0.45, 10); g.fill();
      g.strokeStyle = '#ffd24a'; g.lineWidth = 2; g.beginPath(); g.arc(p.x + p.w / 2, p.y + p.h * 0.32, 9, 0, TAU); g.stroke();
      for (let i = 0; i < 5; i++) blinkers.push({ x: p.x + 8 + i * ((p.w - 16) / 4), y: p.y + p.h - 10, rgb: ['255,80,200', '255,210,80', '80,200,255', '120,255,160', '255,120,80'][i], rate: 4 + i, ph: i, size: 2.6 });
      break;
    }
    case 'bookshelf': {
      g.fillStyle = '#5a3d2e'; rr(g, p.x, p.y, p.w, p.h, 3); g.fill(); g.stroke();
      for (let y = p.y + 4; y < p.y + p.h - 6; y += 12) {
        let x = p.x + 4;
        while (x < p.x + p.w - 6) { const bw = 3 + rand() * 4; g.fillStyle = ['#ff6fb5', '#36e2ff', '#ffd24a', '#8f7bff', '#46f0a0', '#e8ecf6'][Math.floor(rand() * 6)]; g.fillRect(x, y + rand() * 2, bw, 9); x += bw + 1; }
      }
      break;
    }
    case 'piano': {
      g.fillStyle = '#14151f'; rr(g, p.x, p.y, p.w, p.h, 8); g.fill(); g.stroke();
      g.fillStyle = '#f2f2f7'; g.fillRect(p.x + 6, p.y + p.h - 16, p.w - 12, 10);
      g.fillStyle = '#14151f'; for (let x = p.x + 10; x < p.x + p.w - 10; x += 7) if ((x / 7 | 0) % 7 !== 2) g.fillRect(x, p.y + p.h - 16, 3, 6);
      break;
    }
    case 'claw': {
      g.fillStyle = '#e04f8a'; rr(g, p.x, p.y, p.w, p.h, 6); g.fill(); g.stroke();
      g.fillStyle = 'rgba(180,230,255,.35)'; rr(g, p.x + 5, p.y + 5, p.w - 10, p.h * 0.55, 3); g.fill();
      for (let i = 0; i < 7; i++) { g.fillStyle = ['#ffd24a', '#36e2ff', '#ff9a2e', '#c084ff', '#46f0a0'][i % 5]; g.beginPath(); g.arc(p.x + 12 + (i % 4) * 11, p.y + p.h * 0.48 - Math.floor(i / 4) * 8, 5, 0, TAU); g.fill(); }
      g.strokeStyle = '#d9dce8'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(p.x + p.w / 2, p.y + 6); g.lineTo(p.x + p.w / 2, p.y + 18); g.moveTo(p.x + p.w / 2 - 5, p.y + 22); g.lineTo(p.x + p.w / 2, p.y + 18); g.lineTo(p.x + p.w / 2 + 5, p.y + 22); g.stroke();
      g.fillStyle = '#ffd24a'; g.font = '800 7px Orbitron, sans-serif'; g.textAlign = 'center'; g.fillText('CLAW', p.x + p.w / 2, p.y + p.h - 12);
      blinkers.push({ x: p.x + 8, y: p.y + p.h - 6, rgb: '255,80,200', rate: 5, ph: 0, size: 2.4 }, { x: p.x + p.w - 8, y: p.y + p.h - 6, rgb: '80,200,255', rate: 5, ph: 3, size: 2.4 });
      break;
    }
    case 'fountain': {
      g.fillStyle = '#7d86a8'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = '#2a5f9e'; g.beginPath(); g.arc(p.x, p.y, p.r - 7, 0, TAU); g.fill();
      g.fillStyle = 'rgba(160,230,255,.35)'; g.beginPath(); g.arc(p.x - 8, p.y - 6, p.r * 0.45, 0, TAU); g.fill();
      g.fillStyle = '#b9c0d8'; g.beginPath(); g.arc(p.x, p.y, 9, 0, TAU); g.fill(); g.stroke();
      for (let i = 0; i < 9; i++) { g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(p.x + (rand() - 0.5) * p.r, p.y + (rand() - 0.5) * p.r, 2, 0, TAU); g.fill(); }
      break;
    }
    case 'booth': {
      g.fillStyle = '#c23b6f'; rr(g, p.x, p.y, p.w, p.h, 6); g.fill(); g.stroke();
      g.fillStyle = '#2a0f22'; rr(g, p.x + 8, p.y + 20, p.w - 16, p.h - 26, 4); g.fill();
      g.fillStyle = '#ffd24a'; g.font = '800 8px Orbitron, sans-serif'; g.textAlign = 'center'; g.fillText('PHOTO', p.x + p.w / 2, p.y + 12);
      g.fillStyle = '#e8ecf6'; g.beginPath(); g.arc(p.x + p.w / 2, p.y + 34, 6, 0, TAU); g.fill();
      g.fillStyle = '#1b2350'; g.beginPath(); g.arc(p.x + p.w / 2, p.y + 34, 3, 0, TAU); g.fill();
      blinkers.push({ x: p.x + p.w - 10, y: p.y + 30, rgb: '255,240,200', rate: 1.2, ph: 0, size: 3 });
      break;
    }
    case 'stove': {
      g.fillStyle = '#c9d2e6'; rr(g, p.x, p.y, p.w, p.h, 5); g.fill(); g.stroke();
      g.fillStyle = '#20222e'; for (const dx of [16, p.w - 16]) { g.beginPath(); g.arc(p.x + dx, p.y + p.h / 2, 10, 0, TAU); g.fill(); }
      g.strokeStyle = '#ff7a3d'; g.lineWidth = 2; for (const dx of [16, p.w - 16]) { g.beginPath(); g.arc(p.x + dx, p.y + p.h / 2, 6, 0, TAU); g.stroke(); }
      break;
    }
    case 'habitat': {
      g.fillStyle = '#8a6a44'; rr(g, p.x, p.y, p.w, p.h, 10); g.fill(); g.stroke();
      g.fillStyle = '#e8cf9a'; rr(g, p.x + 8, p.y + 8, p.w - 16, p.h - 16, 6); g.fill();
      for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(170,130,70,${0.2 + rand() * 0.3})`; g.fillRect(p.x + 10 + rand() * (p.w - 20), p.y + 10 + rand() * (p.h - 20), 3, 1.2); }
      g.fillStyle = '#b06a3a'; rr(g, p.x + p.w - 70, p.y + 18, 52, 34, 14); g.fill(); g.stroke();   // little house
      g.fillStyle = '#3a2416'; g.beginPath(); g.arc(p.x + p.w - 44, p.y + 46, 8, Math.PI, 0); g.fill();
      g.fillStyle = '#d8d8e6'; g.beginPath(); g.ellipse(p.x + 50, p.y + p.h - 26, 16, 7, 0, 0, TAU); g.fill(); g.stroke(); // food bowl
      g.strokeStyle = 'rgba(200,230,255,.5)'; g.lineWidth = 2; rr(g, p.x + 2, p.y + 2, p.w - 4, p.h - 4, 9); g.stroke();
      break;
    }
    case 'seats': {
      for (let x = p.x; x < p.x + p.w - 10; x += 38) {
        g.fillStyle = '#7a2440'; rr(g, x, p.y, 34, p.h, 6); g.fill(); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.12)'; rr(g, x + 4, p.y + 3, 26, p.h * 0.4, 4); g.fill();
      }
      break;
    }
    case 'popcorn': {
      g.fillStyle = '#d12b2b'; rr(g, p.x, p.y + p.h * 0.35, p.w, p.h * 0.65, 4); g.fill(); g.stroke();
      g.fillStyle = 'rgba(200,230,255,.45)'; rr(g, p.x + 2, p.y, p.w - 4, p.h * 0.4, 4); g.fill(); g.stroke();
      for (let i = 0; i < 14; i++) { g.fillStyle = '#fff4cc'; g.beginPath(); g.arc(p.x + 6 + rand() * (p.w - 12), p.y + 6 + rand() * (p.h * 0.3), 2.4, 0, TAU); g.fill(); }
      g.fillStyle = '#ffd24a'; g.font = '800 6px Orbitron, sans-serif'; g.textAlign = 'center'; g.fillText('POP', p.x + p.w / 2, p.y + p.h * 0.7);
      break;
    }
    case 'rug': {
      g.fillStyle = p.color || 'rgba(255,111,181,.12)'; rr(g, p.x, p.y, p.w, p.h, 18); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 2; rr(g, p.x + 8, p.y + 8, p.w - 16, p.h - 16, 12); g.stroke();
      break;
    }
  }
  g.restore();
}
