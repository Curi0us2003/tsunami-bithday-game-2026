import { drawLuna, drawBolt } from '../entities/sprites.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

/** Animated character portrait on a small canvas. who: 'luna' | 'bolt' | 'both'. Returns a stop() fn. */
export function portrait(canvas, who, opts = {}) {
  const dpr = Math.min(devicePixelRatio || 1, 2);
  const w = canvas.clientWidth || +canvas.getAttribute('width') || 64;
  const h = canvas.clientHeight || +canvas.getAttribute('height') || 64;
  canvas.width = w * dpr; canvas.height = h * dpr;
  const c = canvas.getContext('2d');
  let raf = 0, stopped = false;
  const t0 = performance.now();
  const frame = (now) => {
    if (stopped || !canvas.isConnected) return;
    const t = (now - t0) / 1000;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    const mood = typeof opts.mood === 'function' ? opts.mood(t) : opts.mood;
    const s = opts.scale || Math.min(w, h) / 60;
    if (who === 'luna') drawLuna(c, w / 2, h / 2 + 8 * s, { t, scale: s, mood, color: opts.color, shadow: opts.shadow });
    else if (who === 'bolt') drawBolt(c, w / 2, h / 2 + 14 * s, { t, scale: s, mood, shadow: opts.shadow });
    else {
      drawLuna(c, w * 0.32, h / 2 + 8 * s, { t, scale: s, mood, color: opts.color });
      drawBolt(c, w * 0.7, h / 2 + 4 * s, { t, scale: s, mood, face: -1 });
    }
    raf = requestAnimationFrame(frame);
  };
  raf = requestAnimationFrame(frame);
  return () => { stopped = true; cancelAnimationFrame(raf); };
}

export function wait(ms) { return new Promise((r) => setTimeout(r, ms)); }

/** Typewriter effect; resolves when done. `skip()` finishes instantly. */
export function typewriter(node, text, cps = 45, onChar) {
  let i = 0, done = false, resolve;
  const p = new Promise((r) => (resolve = r));
  const step = () => {
    if (done) return;
    i++;
    node.textContent = text.slice(0, i);
    if (onChar && i % 2 === 0 && text[i - 1] !== ' ') onChar();
    if (i >= text.length) { done = true; resolve(); return; }
    setTimeout(step, 1000 / cps * (/[.,!?…]/.test(text[i - 1]) ? 5 : 1));
  };
  step();
  return { promise: p, skip() { if (!done) { done = true; node.textContent = text; resolve(); } }, get done() { return done; } };
}
