// The birthday celebration (12:00 AM on her birthday, or the first time she opens the game that
// day) and the countdown on the eve.
import { el, esc, wait } from './dom.js';
import { audio } from '../core/audio.js';
import { drawLuna, drawBolt, heart } from '../entities/sprites.js';
import { Fireworks, Confetti, HAPPY_BIRTHDAY } from '../entities/party.js';

const TAU = Math.PI * 2;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function playHappyBirthday(beat = 0.42) {
  let at = 0;
  const ids = HAPPY_BIRTHDAY.map(([m, b]) => { const id = setTimeout(() => audio.sfx('note', { midi: m, dur: Math.min(0.9, b * beat * 0.95) }), at * 1000); at += b * beat; return id; });
  return () => ids.forEach(clearTimeout);
}

/** The big celebration. kind: 'midnight' | 'today' | 'cake'. Resolves when she closes it. */
export function birthdayCelebration(root, cfg, { kind = 'today', day = 27, month = 12, candles = 5 } = {}) {
  return new Promise((resolve) => {
    const when = kind === 'midnight' ? `12:00 AM · ${day} ${MONTHS[month - 1].toUpperCase()}` : `TODAY IS ${day} ${MONTHS[month - 1].toUpperCase()}`;
    const n = el(`<div class="bday" role="dialog" aria-modal="true" aria-label="Happy birthday">
      <canvas class="bday-canvas"></canvas>
      <div class="bday-text"><span class="bday-time">${esc(when)}</span><h1>${kind === 'midnight' ? 'IT\'S MIDNIGHT…' : 'GUESS WHAT DAY IT IS…'}</h1><p></p></div>
      <div class="bday-hint hidden">Tap the candles to blow them out 🕯️</div>
      <button class="menu-btn primary bday-go hidden">Let's celebrate! 🎉</button>
      <button class="bday-skip" aria-label="Skip">Skip ▸</button>
    </div>`);
    root.appendChild(n);
    requestAnimationFrame(() => n.classList.add('in'));
    const cv = n.querySelector('canvas'), g = cv.getContext('2d');
    const h1 = n.querySelector('h1'), p = n.querySelector('.bday-text p'), hint = n.querySelector('.bday-hint'), go = n.querySelector('.bday-go');
    const fw = new Fireworks(), cf = new Confetti();
    const lit = Array.from({ length: candles }, () => true);
    const smoke = [];
    let phase = 'intro', t = 0, last = performance.now(), done = false, stopSong = null, fwRate = 2.2;
    audio.setTrack('final');
    audio.sfx('powerup');

    const geom = () => {
      const W = innerWidth, H = innerHeight, k = Math.max(0.55, Math.min(1.25, Math.min(W, H) / 640));
      const cx = W / 2, base = H * 0.9;
      return { W, H, k, cx, base, top: base - 150 * k, candleX: (i) => cx + (i - (candles - 1) / 2) * 26 * k, candleY: () => base - 150 * k };
    };

    // story beats
    (async () => {
      await wait(1500); if (done) return;
      h1.innerHTML = `HAPPY BIRTHDAY,<br><b>${esc(cfg.herName.toUpperCase())}</b> 💗`;
      h1.classList.add('pop');
      stopSong = playHappyBirthday();
      for (let i = 0; i < 6; i++) setTimeout(() => { const G = geom(); fw.burst(G.W * (0.15 + Math.random() * 0.7), G.H * (0.15 + Math.random() * 0.3)); audio.sfx('zap', { pitch: 0.5 }); }, i * 380);
      await wait(4200); if (done) return;
      phase = 'candles'; fwRate = 0.7;
      hint.classList.remove('hidden');
    })();

    const blow = (i) => {
      if (phase !== 'candles' || !lit[i]) return;
      lit[i] = false;
      audio.sfx('whoosh');
      const G = geom();
      for (let s = 0; s < 8; s++) smoke.push({ x: G.candleX(i), y: G.candleY(i) - 26 * G.k, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 30, life: 0 });
      if (lit.every((x) => !x)) wish();
    };
    const wish = async () => {
      phase = 'wish';
      hint.classList.add('hidden');
      h1.innerHTML = 'Make a wish… ✨';
      h1.classList.remove('pop'); void h1.offsetWidth; h1.classList.add('pop');
      await wait(2600); if (done) return;
      const G = geom();
      cf.pop(G.cx, G.top, 220);
      for (let i = 0; i < 8; i++) setTimeout(() => fw.burst(G.W * (0.1 + Math.random() * 0.8), G.H * (0.1 + Math.random() * 0.35), undefined, 80, i % 2 === 0), i * 220);
      audio.sfx('success');
      phase = 'party'; fwRate = 1.6;
      h1.innerHTML = `Happy Birthday, ${esc(cfg.herName)}! 🎂`;
      h1.classList.remove('pop'); void h1.offsetWidth; h1.classList.add('pop');
      p.textContent = cfg.birthdayLine + (cfg.fromName ? `\n— ${cfg.fromName}` : '');
      go.classList.remove('hidden'); go.focus();
    };

    cv.addEventListener('pointerdown', (e) => {
      const G = geom();
      for (let i = 0; i < candles; i++) if (Math.abs(e.clientX - G.candleX(i)) < 16 * G.k && e.clientY > G.candleY(i) - 50 * G.k && e.clientY < G.candleY(i) + 20 * G.k) { blow(i); return; }
      // tapping near the cake blows the next candle (easier on phones)
      if (Math.abs(e.clientX - G.cx) < 120 * G.k && e.clientY > G.top - 60 * G.k) blow(lit.indexOf(true));
    });
    const key = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); finish(); }
      else if ((e.key === ' ' || e.key === 'Enter') && phase === 'candles') { e.preventDefault(); e.stopImmediatePropagation(); blow(lit.indexOf(true)); }
    };
    addEventListener('keydown', key, true);
    const finish = () => {
      if (done) return; done = true;
      stopSong?.();
      removeEventListener('keydown', key, true);
      n.classList.remove('in'); n.classList.add('out');
      setTimeout(() => n.remove(), 500);
      resolve();
    };
    go.addEventListener('click', () => { audio.sfx('click'); finish(); });
    n.querySelector('.bday-skip').addEventListener('click', finish);

    const frame = (now) => {
      if (!n.isConnected || done) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      const G = geom(), dpr = Math.min(devicePixelRatio || 1, 2);
      if (cv.width !== G.W * dpr) { cv.width = G.W * dpr; cv.height = G.H * dpr; }
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      const bg = g.createLinearGradient(0, 0, 0, G.H); bg.addColorStop(0, '#0a0420'); bg.addColorStop(1, '#2a0d34');
      g.fillStyle = bg; g.fillRect(0, 0, G.W, G.H);
      for (let i = 0; i < 90; i++) { g.globalAlpha = 0.3 + Math.sin(t * 2 + i) * 0.25; g.fillStyle = '#fff'; g.fillRect((i * 137.5) % G.W, (i * 71.3) % (G.H * 0.7), 1.5, 1.5); }
      g.globalAlpha = 1;
      fw.update(dt, { x: 0, y: 0, w: G.W, h: G.H * 0.85 }, fwRate, () => { if (Math.random() < 0.5) audio.sfx('zap', { pitch: 0.45 }); });
      fw.draw(g);
      // floor glow
      const fl = g.createRadialGradient(G.cx, G.base, 10, G.cx, G.base, G.W * 0.5);
      fl.addColorStop(0, 'rgba(255,111,181,.25)'); fl.addColorStop(1, 'rgba(255,111,181,0)');
      g.fillStyle = fl; g.fillRect(0, G.base - 200, G.W, 300);
      drawCake(g, G, lit, t);
      // smoke from blown candles
      for (let i = smoke.length - 1; i >= 0; i--) { const s = smoke[i]; s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.life > 1.6) { smoke.splice(i, 1); continue; } g.fillStyle = `rgba(220,220,235,${0.4 * (1 - s.life / 1.6)})`; g.beginPath(); g.arc(s.x, s.y, 4 + s.life * 8, 0, TAU); g.fill(); }
      // the two of them, dancing in party hats
      const sc = Math.max(1.6, Math.min(3.4, G.H / 240)), hop = (o) => Math.abs(Math.sin(t * 6 + o)) * 10;
      drawLuna(g, G.cx - 150 * G.k - 40, G.base - 30 * sc * 0.6 - hop(0), { t, scale: sc, face: 1, mood: phase === 'wish' ? 'love' : 'happy', hat: true, tilt: Math.sin(t * 6) * 0.6, color: cfg.playerAccentColor });
      drawBolt(g, G.cx + 150 * G.k + 40, G.base - 22 * sc * 0.6 - hop(1.4) * 0.6, { t, scale: sc, face: -1, mood: phase === 'wish' ? 'love' : 'happy', hat: true, wave: true });
      if (phase === 'party') for (let i = 0; i < 3; i++) heart(g, G.cx + Math.sin(t * 2 + i * 2) * 60 * G.k, G.top - 70 * G.k - ((t * 40 + i * 30) % 90), 1.6 * G.k, '#ff6fb5');
      cf.update(dt, G.W, G.H, phase === 'party' ? 40 : phase === 'intro' ? 25 : 10);
      cf.draw(g);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
}

function drawCake(g, G, lit, t) {
  const { cx, base, k } = G;
  const tier = (w, h, y, col, icing) => {
    g.fillStyle = col; g.beginPath(); g.roundRect ? g.roundRect(cx - w / 2, y - h, w, h, 8 * k) : g.rect(cx - w / 2, y - h, w, h); g.fill();
    g.fillStyle = icing; g.beginPath();
    g.moveTo(cx - w / 2, y - h + 4 * k);
    for (let x = -w / 2; x <= w / 2; x += 14 * k) g.quadraticCurveTo(cx + x + 7 * k, y - h + 18 * k, cx + x + 14 * k, y - h + 4 * k);
    g.lineTo(cx + w / 2, y - h); g.lineTo(cx - w / 2, y - h); g.closePath(); g.fill();
  };
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(cx, base + 4, 140 * k, 14 * k, 0, 0, TAU); g.fill();
  g.fillStyle = '#d9dce8'; g.beginPath(); g.ellipse(cx, base, 130 * k, 12 * k, 0, 0, TAU); g.fill();
  tier(220 * k, 62 * k, base, '#c2357a', '#ffd6ea');
  tier(160 * k, 48 * k, base - 62 * k, '#ff6fb5', '#fff3f8');
  tier(110 * k, 40 * k, base - 110 * k, '#ffb3d1', '#ffffff');
  for (let i = 0; i < 7; i++) { g.fillStyle = ['#ffd24a', '#36e2ff', '#46f0a0', '#c084ff'][i % 4]; g.beginPath(); g.arc(cx - 95 * k + i * 32 * k, base - 22 * k, 4 * k, 0, TAU); g.fill(); }
  // candles
  lit.forEach((on, i) => {
    const x = G.candleX(i), y = G.candleY(i);
    g.fillStyle = ['#36e2ff', '#ffd24a', '#46f0a0', '#c084ff', '#ff9a2e'][i % 5];
    g.fillRect(x - 4 * k, y - 28 * k, 8 * k, 28 * k);
    g.fillStyle = 'rgba(255,255,255,.6)'; for (let s = 0; s < 3; s++) g.fillRect(x - 4 * k, y - 24 * k + s * 9 * k, 8 * k, 2 * k);
    g.strokeStyle = '#333'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y - 28 * k); g.lineTo(x, y - 33 * k); g.stroke();
    if (on) {
      const f = 1 + Math.sin(t * 20 + i) * 0.12;
      const fg = g.createRadialGradient(x, y - 40 * k, 0, x, y - 40 * k, 20 * k);
      fg.addColorStop(0, 'rgba(255,220,120,.6)'); fg.addColorStop(1, 'rgba(255,220,120,0)');
      g.fillStyle = fg; g.beginPath(); g.arc(x, y - 40 * k, 20 * k, 0, TAU); g.fill();
      g.fillStyle = '#ffd24a'; g.beginPath(); g.ellipse(x, y - 41 * k, 4.5 * k, 9 * k * f, Math.sin(t * 7 + i) * 0.15, 0, TAU); g.fill();
      g.fillStyle = '#fff6d0'; g.beginPath(); g.ellipse(x, y - 39 * k, 2 * k, 4.5 * k * f, 0, 0, TAU); g.fill();
    }
  });
}

/** the countdown on the eve: a small pill for the last hour, big numbers for the last 10 seconds */
export class BirthdayCountdown {
  constructor(root, cfg) { this.root = root; this.cfg = cfg; this.node = null; }
  set(secs) {
    if (secs <= 0 || secs > 3600) { this.remove(); return; }
    if (!this.node) {
      this.node = el('<div class="bday-count" aria-live="polite"><span></span><b></b></div>');
      this.root.appendChild(this.node);
    }
    const big = secs <= 10;
    this.node.classList.toggle('big', big);
    const mm = String(Math.floor(secs / 60)).padStart(2, '0'), ss = String(secs % 60).padStart(2, '0');
    this.node.querySelector('span').textContent = big ? '' : `🎂 ${this.cfg.herName}'s birthday begins in`;
    const b = this.node.querySelector('b');
    const txt = big ? String(secs) : `${mm}:${ss}`;
    if (b.textContent !== txt) { b.textContent = txt; if (big) { b.classList.remove('tick'); void b.offsetWidth; b.classList.add('tick'); audio.sfx('tick'); } }
  }
  remove() { this.node?.remove(); this.node = null; }
}
