// Speech bubbles over the robots, shared by both ships. They dodge the "E" prompt and each other.
import { rr } from '../entities/sprites.js';

export function wrap(c, text, max) {
  const words = String(text).split(' '), lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (c.measureText(test).width > max && cur) { lines.push(cur); cur = w; } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}

const overlaps = (a, b, pad = 8) => a && b && a.x < b.x + b.w + pad && a.x + a.w + pad > b.x && a.y < b.y + b.h + pad && a.y + a.h + pad > b.y;

/**
 * Draw a speech bubble whose tail points at (x, tipY). `avoid` = rects to stay clear of
 * (the bubble is lifted above them). Returns the bubble rect.
 */
export function drawBubble(c, { x, tipY, text, alpha = 1, who = 'bolt', avoid = [] }) {
  c.save();
  c.globalAlpha = alpha;
  c.font = '600 13px Rajdhani, sans-serif';
  const lines = wrap(c, text, 210);
  const w = Math.max(...lines.map((l) => c.measureText(l).width)) + 20, h = lines.length * 16 + 12;
  const r = { x: x - w / 2, y: tipY - 8 - h, w, h };
  for (let i = 0; i < 3; i++) for (const a of avoid) if (overlaps(r, a)) r.y = a.y - 12 - h;
  const luna = who === 'luna';
  c.fillStyle = luna ? 'rgba(30,8,24,.93)' : 'rgba(8,14,26,.92)';
  rr(c, r.x, r.y, w, h, 6); c.fill();
  c.strokeStyle = luna ? 'rgba(255,111,181,.9)' : 'rgba(255,192,107,.8)'; c.lineWidth = 1.5; c.stroke();
  // tail: points straight down at the speaker when the bubble sits right above, else a short stub
  const near = tipY - (r.y + h) < 30;
  c.beginPath(); c.moveTo(x - 6, r.y + h); c.lineTo(x, r.y + h + (near ? tipY - (r.y + h) : 8)); c.lineTo(x + 6, r.y + h); c.closePath();
  c.fill();
  c.fillStyle = luna ? '#ffd6ea' : '#ffe3bf'; c.textAlign = 'left'; c.textBaseline = 'top';
  lines.forEach((l, i) => c.fillText(l, r.x + 10, r.y + 7 + i * 16));
  c.restore();
  return r;
}
