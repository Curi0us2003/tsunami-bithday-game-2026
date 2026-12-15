// FOREVER STARTS HERE — scenes 3-6 of the ending (scenes 1-2 play in the ship, see game.js):
//  3 THE MEMORIES       every photograph orbits the two robots as a hologram
//  4 THE SURPRISE       the holograms fold into a heart + the birthday message
//  5 THE FINAL LETTER   a glowing envelope: "ONE MORE MEMORY?" → animated letter
//  6 THE ENDING         the two of them sitting together, watching the stars
import { el, esc, typewriter, wait } from './dom.js';
import { photoFrame, loadImages } from './photos.js';
import { drawLuna, drawBolt, lunaThruster, heart } from '../entities/sprites.js';
import { audio } from '../core/audio.js';

const TAU = Math.PI * 2;
const heartPoint = (t) => ({ x: 16 * Math.sin(t) ** 3, y: -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) });

export class Finale {
  constructor(root, game) {
    this.game = game;
    this.cfg = game.cfg;
    this.node = el(`<div class="finale">
      <canvas class="fin-canvas"></canvas>
      <div class="fin-caption" aria-live="polite"></div>
      <div class="fin-layer"></div>
      <button class="fin-skip" aria-label="Skip scene">SKIP ▸</button>
    </div>`);
    root.appendChild(this.node);
    this.canvas = this.node.querySelector('.fin-canvas');
    this.layer = this.node.querySelector('.fin-layer');
    this.caption = this.node.querySelector('.fin-caption');
    this.t0 = performance.now();
    this.phase = 'orbit';
    this.phaseT = 0;
    this.holos = [];
    this.hearts = [];
    this.shooting = [];
    this.stars = Array.from({ length: 520 }, () => ({ x: Math.random(), y: Math.random() * 0.85, s: Math.random() * 1.8 + 0.3, tw: Math.random() * 6 }));
    this.mood = 'love';
    this.sitting = false;
    this._skip = null;
    this.node.querySelector('.fin-skip').addEventListener('click', () => this._skip?.());
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  /** wait for ms, or until the player taps "skip" */
  hold(ms) {
    return new Promise((r) => {
      const done = () => { clearTimeout(id); this._skip = null; r(); };
      const id = setTimeout(done, ms);
      this._skip = done;
    });
  }

  async run(memories) {
    audio.setTrack('final');
    // ---- scene 3: the memories
    const photos = [
      ...memories.flatMap((m) => (m.photos[0] ? [{ src: m.photos[0], title: m.title }] : [])),
      ...(this.cfg.ourFavourites || []).map((p) => ({ src: p.src, title: p.caption })),
    ];
    const imgs = await loadImages(photos.map((p) => p.src));
    this.holos = photos.map((p, i) => ({ img: imgs[i], title: p.title, k: i, n: photos.length, x: 0, y: 0, s: 0.2, a: 0 })).filter((h) => h.img);
    this.setPhase('orbit');
    this.say('Every memory you brought home…');
    audio.sfx('unlock');
    await this.hold(9000);
    // ---- scene 4: the birthday surprise
    this.setPhase('heart');
    this.say('');
    audio.sfx('powerup');
    await this.hold(2600);
    const bday = el(`<div class="fin-bday"><span>HAPPY BIRTHDAY,</span><b>${esc(this.cfg.herName.toUpperCase())}</b><p></p></div>`);
    this.layer.appendChild(bday);
    for (let i = 0; i < 40; i++) setTimeout(() => this._heart(), i * 80);
    audio.sfx('success');
    await wait(1800);
    const line = typewriter(bday.querySelector('p'), this.cfg.birthdayLine, 30, () => audio.sfx('type'));
    this._skip = () => line.skip();
    await line.promise;
    await this.hold(4200);
    bday.classList.add('out'); await wait(700); bday.remove();
    // ---- scene 5: the final letter
    this.setPhase('letter');
    await this.envelope();
    await this.letter();
    // ---- scene 6: the ending
    return this.ending();
  }

  setPhase(p) { this.phase = p; this.phaseT = 0; }
  say(text) { this.caption.textContent = text; this.caption.classList.toggle('show', !!text); }

  _heart() {
    const W = innerWidth, H = innerHeight;
    this.hearts.push({ x: W / 2 + (Math.random() - 0.5) * W * 0.6, y: H * 0.85, vy: -40 - Math.random() * 70, vx: (Math.random() - 0.5) * 30, s: 1 + Math.random() * 1.6, life: 0, max: 4 + Math.random() * 2 });
  }

  envelope() {
    return new Promise((res) => {
      const box = el(`<div class="fin-env">
        <button class="env big" aria-label="Open the final letter">
          <span class="env-back"></span>
          <span class="env-letter"><b>${esc(this.cfg.finalLetter.title || 'Happy Birthday')}</b><small>for ${esc(this.cfg.herName)}</small></span>
          <span class="env-front"></span><span class="env-flap"></span><span class="env-seal">♥</span>
        </button>
        <button class="menu-btn primary fin-more">ONE MORE MEMORY?</button>
      </div>`);
      this.layer.appendChild(box);
      audio.sfx('scan');
      const env = box.querySelector('.env');
      const open = async () => {
        if (env.classList.contains('open')) return;
        env.classList.add('open');
        audio.sfx('whoosh'); audio.sfx('unlock');
        await wait(1300);
        box.remove();
        res();
      };
      env.addEventListener('click', open);
      box.querySelector('.fin-more').addEventListener('click', open);
      setTimeout(() => box.querySelector('.fin-more').focus(), 300);
    });
  }

  letter() {
    return new Promise((res) => {
      const L = this.cfg.finalLetter;
      const box = el(`<div class="fin-panel fin-letter" role="dialog" aria-label="The birthday letter">
        <div class="fin-letter-head">${esc(L.title || 'Happy Birthday')}</div>
        <div class="fin-photo"></div>
        <div class="fin-text"></div>
        <div class="fin-sig">${esc(L.signature || '')}</div>
        <button class="menu-btn primary fin-next hidden">Close the letter</button>
      </div>`);
      this.layer.appendChild(box);
      if (L.image) box.querySelector('.fin-photo').appendChild(photoFrame(L.image, { alt: '', photos: [L.image], title: L.title }));
      else box.querySelector('.fin-photo').remove();
      const textEl = box.querySelector('.fin-text');
      const paras = String(L.message || '').split(/\n\s*\n/);
      let skip = false, cur = null;
      box.addEventListener('pointerdown', (e) => { if (!e.target.closest('button, .holo-photo')) { skip = true; cur?.skip(); } });
      const key = (e) => { if (e.key === ' ' || e.key === 'Enter') { skip = true; cur?.skip(); } };
      addEventListener('keydown', key);
      (async () => {
        for (const p of paras) {
          const pe = document.createElement('p'); textEl.appendChild(pe);
          if (skip) { pe.textContent = p; continue; }
          cur = typewriter(pe, p, 34, () => audio.sfx('type'));
          await cur.promise;
          await wait(skip ? 0 : 450);
        }
        box.querySelector('.fin-sig').classList.add('show');
        const b = box.querySelector('.fin-next'); b.classList.remove('hidden'); b.focus();
        b.addEventListener('click', () => { removeEventListener('keydown', key); audio.sfx('click'); box.remove(); res(); });
      })();
    });
  }

  ending() {
    return new Promise((res) => {
      this.setPhase('end');
      this.sitting = true;
      this.node.classList.add('ending');
      this.node.querySelector('.fin-skip').remove();
      const box = el(`<div class="fin-end">
        <p class="fin-quote">${esc(this.cfg.endingLine)}</p>
        <div class="row">
          <button class="menu-btn" data-a="archive">Revisit our memories</button>
          <button class="menu-btn" data-a="ship">Explore again</button>
          <button class="menu-btn primary" data-a="menu">Main menu</button>
        </div>
      </div>`);
      this.layer.appendChild(box);
      box.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', async () => {
        audio.sfx('click');
        const a = b.dataset.a;
        if (a === 'archive') { const r = await this.game.openArchive(true); if (r === 'letter') { box.classList.add('hidden'); await this.letter(); box.classList.remove('hidden'); } return; }
        this.destroy(); res(a);
      }));
      setTimeout(() => box.querySelector('[data-a="menu"]').focus(), 400);
    });
  }

  _loop(now) {
    if (!this.node.isConnected) return;
    const c = this.canvas, dpr = Math.min(devicePixelRatio || 1, 2), W = innerWidth, H = innerHeight;
    if (c.width !== W * dpr || c.height !== H * dpr) { c.width = W * dpr; c.height = H * dpr; }
    const g = c.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = (now - this.t0) / 1000, dt = 1 / 60;
    this.phaseT += dt;
    // slow camera drift (scene 3 moves "around the room")
    const camX = Math.sin(t * 0.13) * 26, camY = Math.cos(t * 0.11) * 10;
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#060a1e'); bg.addColorStop(0.55, '#1c1238'); bg.addColorStop(1, '#3a1a3c');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (const s of this.stars) { g.globalAlpha = 0.45 + Math.sin(t * 1.6 + s.tw) * 0.35; g.fillStyle = '#fff'; g.fillRect(s.x * W + camX * 0.3, s.y * H + camY * 0.3, s.s, s.s); }
    g.globalAlpha = 1;
    g.save(); g.translate(W / 2 + camX * 0.5, H * 0.3); g.rotate(-0.35);
    const gb = g.createRadialGradient(0, 0, 0, 0, 0, W * 0.6);
    gb.addColorStop(0, 'rgba(255,170,220,.22)'); gb.addColorStop(0.4, 'rgba(120,140,255,.12)'); gb.addColorStop(1, 'rgba(0,0,0,0)');
    g.scale(1, 0.22); g.fillStyle = gb; g.beginPath(); g.arc(0, 0, W * 0.6, 0, TAU); g.fill(); g.restore();
    if (Math.random() < 0.025) this.shooting.push({ x: Math.random() * W, y: Math.random() * H * 0.4, vx: 500 + Math.random() * 300, vy: 180 + Math.random() * 120, life: 0 });
    for (const s of this.shooting) {
      s.life += dt; s.x += s.vx * dt; s.y += s.vy * dt;
      const gr = g.createLinearGradient(s.x, s.y, s.x - s.vx * 0.12, s.y - s.vy * 0.12);
      gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.strokeStyle = gr; g.lineWidth = 2; g.beginPath(); g.moveTo(s.x, s.y); g.lineTo(s.x - s.vx * 0.12, s.y - s.vy * 0.12); g.stroke();
    }
    this.shooting = this.shooting.filter((s) => s.life < 1.4);
    const pr = Math.min(W, H) * 0.12, px = W * 0.82 + camX * 0.6, py = H * 0.2;
    const pg = g.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
    pg.addColorStop(0, '#ffd2e6'); pg.addColorStop(0.6, '#c05a9a'); pg.addColorStop(1, '#3a1840');
    g.fillStyle = pg; g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill();

    // the robots on the window ledge
    const ending = this.phase === 'end';
    this.ledgeK = (this.ledgeK ?? 0.84) + ((ending ? (H < 620 ? 0.6 : 0.68) : 0.84) - (this.ledgeK ?? 0.84)) * 0.04;
    const ly = H * this.ledgeK;
    const lg = g.createLinearGradient(0, ly, 0, H); lg.addColorStop(0, '#3a2c4e'); lg.addColorStop(1, '#120c1c');
    g.fillStyle = lg; g.fillRect(0, ly, W, H - ly);
    g.fillStyle = 'rgba(255,111,181,.45)'; g.fillRect(0, ly, W, 2);
    const sc = Math.max(1.5, Math.min(4.2, H / 190, W / 160));
    const cx = W / 2 + camX * 0.9;
    const lean = Math.min(1, t / 6);
    const sit = this.sitting ? 8 * sc : 0;
    const lunaX = cx - 32 * sc + lean * 5 * sc, boltX = cx + 30 * sc - lean * 4 * sc;
    // holograms behind the robots (back half of the orbit)
    const centre = { x: cx, y: ly - 60 * sc };
    const placed = this._placeHolos(W, H, centre, t, sc);
    placed.filter((h) => h.depth < 0.5).forEach((h) => this._drawHolo(g, h));
    g.save(); g.globalCompositeOperation = 'lighter'; lunaThruster(g, lunaX, ly - 24 * sc + sit, { t }); g.restore();
    drawLuna(g, lunaX, ly - 24 * sc + sit, { t, scale: sc, face: 1, mood: this.mood, color: this.cfg.playerAccentColor, tilt: lean * 0.25, hover: !this.sitting });
    drawBolt(g, boltX, ly - 21 * sc, { t, scale: sc, face: -1, mood: this.mood });
    placed.filter((h) => h.depth >= 0.5).forEach((h) => this._drawHolo(g, h));
    if (Math.random() < (this.phase === 'heart' ? 0.1 : 0.03)) this._heart();
    for (const h of this.hearts) { h.life += dt; h.x += h.vx * dt; h.y += h.vy * dt; g.globalAlpha = Math.max(0, 1 - h.life / h.max); heart(g, h.x, h.y, h.s * 2.2, '#ff6fb5'); }
    g.globalAlpha = 1;
    this.hearts = this.hearts.filter((h) => h.life < h.max);
    requestAnimationFrame(this._loop);
  }

  _placeHolos(W, H, centre, t, sc) {
    const n = this.holos.length;
    const fit = Math.min(1, Math.sqrt(10 / Math.max(1, n)));
    const out = [];
    this.holos.forEach((h, i) => {
      let tx, ty, ts, depth, alpha;
      if (this.phase === 'orbit') {
        const a = (i / Math.max(1, n)) * TAU + t * 0.35;
        tx = centre.x + Math.cos(a) * Math.min(W * 0.42, 420);
        ty = centre.y + Math.sin(a) * 60 - 40;
        depth = (Math.sin(a) + 1) / 2;
        ts = 0.55 + depth * 0.6; alpha = 0.45 + depth * 0.55;
      } else if (this.phase === 'heart') {
        const p = heartPoint((i / Math.max(1, n)) * TAU);
        const k = Math.min(W, H) / 60;
        tx = W / 2 + p.x * k; ty = H * 0.6 + p.y * k;
        depth = 0; ts = 0.5; alpha = 0.95;
      } else if (this.phase === 'letter') {
        const p = heartPoint((i / Math.max(1, n)) * TAU + t * 0.1);
        const k = Math.min(W, H) / 60;
        tx = W / 2 + p.x * k; ty = H * 0.6 + p.y * k; depth = 0; ts = 0.42; alpha = 0.22;
      } else {
        tx = W / 2 + Math.cos(i + t * 0.05) * W * 0.45; ty = H * 0.15 + (i % 3) * 30; depth = 0; ts = 0.25; alpha = 0.1;
      }
      ts *= fit; // many photos → slightly smaller so the heart stays readable
      h.x += (tx - h.x) * 0.06; h.y += (ty - h.y) * 0.06; h.s += (ts - h.s) * 0.06; h.a += (alpha - h.a) * 0.06;
      out.push({ ...h, depth, base: 130 * Math.max(0.7, Math.min(1.3, W / 1100)) });
    });
    return out;
  }

  _drawHolo(g, h) {
    const w = h.base * h.s, ratio = h.img.naturalHeight / h.img.naturalWidth || 0.75, hh = w * ratio;
    g.save();
    g.globalAlpha = Math.max(0, Math.min(1, h.a));
    g.translate(h.x, h.y);
    g.fillStyle = 'rgba(54,226,255,.12)'; g.fillRect(-w / 2 - 6, -hh / 2 - 6, w + 12, hh + 12);
    g.drawImage(h.img, -w / 2, -hh / 2, w, hh);
    g.strokeStyle = 'rgba(160,240,255,.9)'; g.lineWidth = 1.5; g.strokeRect(-w / 2 - 3, -hh / 2 - 3, w + 6, hh + 6);
    g.fillStyle = 'rgba(54,226,255,.08)';
    for (let y = -hh / 2; y < hh / 2; y += 3) g.fillRect(-w / 2, y, w, 1);
    if (this.phase === 'orbit' && h.depth > 0.85 && h.title) {
      g.font = '700 13px Rajdhani, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff';
      g.fillText(h.title, 0, hh / 2 + 18);
    }
    g.restore();
  }

  destroy() { this.node.remove(); }
}
