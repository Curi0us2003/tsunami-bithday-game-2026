// Title screen, story intro, character intro, difficulty select, settings, credits, pause, failure, map.
import { el, esc, portrait, typewriter, wait } from './dom.js';
import { drawLuna, drawBolt, lunaThruster, heart } from '../entities/sprites.js';
import { DIFFICULTY } from '../core/difficulty.js';
import { audio } from '../core/audio.js';
import { LEVELS } from '../levels.js';

const TAU = Math.PI * 2;

// ------------------------------------------------------------------ title
// The title screen is an observation deck: a huge paned window onto a slowly turning galaxy,
// shutters that slide open in the opening animation, and the two robots standing together.
export class TitleScreen {
  constructor(root, game) {
    this.game = game;
    const cfg = game.cfg;
    let li = 0;
    const letters = cfg.gameTitle.split(' ').map((word) => `<span class="tw">${[...word].map((ch) => `<span style="--i:${li++}">${esc(ch)}</span>`).join('')}</span>`).join(' ');
    this.node = el(`<div class="title-screen">
      <canvas class="title-canvas"></canvas>
      <div class="title-block">
        <h1 class="title-main">${letters}</h1>
        <div class="title-kicker">${esc(cfg.gameSubtitle)}</div>
        <p class="title-sub">“${esc(cfg.tagline)}”</p>
      </div>
      <div class="title-press">PRESS ANY KEY</div>
      <nav class="title-menu" aria-label="Main menu"></nav>
      <div class="title-foot">${esc(cfg.shipName)} · v2.0</div>
    </div>`);
    root.appendChild(this.node);
    this.canvas = this.node.querySelector('.title-canvas');
    this.t0 = performance.now();
    this.ready = false;
    this.stars = Array.from({ length: 380 }, () => ({ x: Math.random(), y: Math.random(), s: Math.random() * 1.6 + 0.3, tw: Math.random() * 6, z: 0.2 + Math.random() * 0.8 }));
    this.arms = Array.from({ length: 900 }, (_, i) => ({ arm: i % 3, d: Math.random(), j: (Math.random() - 0.5) * 0.5, s: Math.random() * 1.4 + 0.3, c: Math.random() }));
    this.dust = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), v: 0.004 + Math.random() * 0.012, s: 0.8 + Math.random() * 1.6, p: Math.random() * TAU }));
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
    this._skip = (e) => {
      if (this.ready) return;
      e?.preventDefault?.();
      audio.unlock();
      this.reveal();
    };
    addEventListener('keydown', this._skip);
    this.node.addEventListener('pointerdown', this._skip);
    this.timer = setTimeout(() => this.node.classList.add('press-ready'), 4600);
    requestAnimationFrame(() => this.node.classList.add('play'));
  }

  reveal() {
    if (this.ready) return;
    this.ready = true;
    clearTimeout(this.timer);
    this.node.classList.add('play', 'interactive');
    this.t0 = Math.min(this.t0, performance.now() - 6000);
    audio.setTrack('menu');
    this.renderMenu();
  }

  renderMenu() {
    const g = this.game, hasSave = g.save?.started;
    const items = [
      hasSave ? ['continue', g.save.finished ? 'Continue Journey · Explore' : 'Continue Journey', true] : null,
      ['new', 'Start Journey', !hasSave],
      ['archive', 'Memory Archive'],
      ['settings', 'Settings'],
      ['credits', 'Credits'],
      g.dev ? ['levels', 'Level Select (dev)'] : null,
    ].filter(Boolean);
    const nav = this.node.querySelector('.title-menu');
    nav.innerHTML = items.map(([id, label, primary], i) => `<button class="menu-btn ${primary ? 'primary' : ''}" data-id="${id}" style="--i:${i}">${label}</button>`).join('');
    nav.querySelectorAll('button').forEach((b) => {
      b.addEventListener('mouseenter', () => audio.sfx('hover'));
      b.addEventListener('click', () => { audio.sfx('click'); g.onMenu(b.dataset.id); });
    });
    setTimeout(() => nav.querySelector('button')?.focus(), 400);
  }

  _loop(now) {
    if (!this.node.isConnected) return;
    const c = this.canvas, dpr = Math.min(devicePixelRatio || 1, 2);
    const W = innerWidth, H = innerHeight;
    if (c.width !== W * dpr || c.height !== H * dpr) { c.width = W * dpr; c.height = H * dpr; }
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = (now - this.t0) / 1000;
    const ease = (k) => 1 - Math.pow(1 - Math.max(0, Math.min(1, k)), 3);
    // ---- the window: galaxy outside
    const wx = W * 0.04, wy = H * 0.05, ww = W * 0.92, wh = H * 0.7;
    g.fillStyle = '#010209'; g.fillRect(0, 0, W, H);
    g.save();
    g.beginPath(); if (g.roundRect) g.roundRect(wx, wy, ww, wh, 34); else g.rect(wx, wy, ww, wh); g.clip();
    const sky = g.createLinearGradient(0, wy, 0, wy + wh);
    sky.addColorStop(0, '#03061a'); sky.addColorStop(1, '#120a26');
    g.fillStyle = sky; g.fillRect(wx, wy, ww, wh);
    for (const s of this.stars) {
      const x = wx + ((s.x * ww + t * 4 * s.z) % ww), y = wy + s.y * wh;
      g.globalAlpha = 0.35 + Math.sin(t * 1.8 + s.tw) * 0.3; g.fillStyle = '#eaf4ff'; g.fillRect(x, y, s.s, s.s);
    }
    // spiral galaxy, slowly turning
    const gx = wx + ww * 0.62, gy = wy + wh * 0.4, gr = Math.min(ww, wh) * 0.42;
    const core = g.createRadialGradient(gx, gy, 0, gx, gy, gr * 0.5);
    core.addColorStop(0, 'rgba(255,230,245,.9)'); core.addColorStop(0.25, 'rgba(255,150,210,.35)'); core.addColorStop(1, 'rgba(90,80,200,0)');
    g.globalAlpha = 1; g.fillStyle = core; g.beginPath(); g.arc(gx, gy, gr * 0.5, 0, TAU); g.fill();
    g.save(); g.translate(gx, gy); g.scale(1, 0.42); g.rotate(t * 0.03);
    for (const p of this.arms) {
      const a = p.arm * (TAU / 3) + p.d * 5.2 + p.j, r = p.d * gr * 1.05;
      g.globalAlpha = (1 - p.d) * 0.8;
      g.fillStyle = p.c < 0.5 ? '#bcd6ff' : p.c < 0.8 ? '#ffc4e4' : '#ffffff';
      g.fillRect(Math.cos(a) * r, Math.sin(a) * r, p.s, p.s);
    }
    g.restore();
    const neb = g.createRadialGradient(wx + ww * 0.25, wy + wh * 0.3, 10, wx + ww * 0.25, wy + wh * 0.3, ww * 0.45);
    neb.addColorStop(0, 'rgba(58,123,255,.18)'); neb.addColorStop(1, 'rgba(58,123,255,0)');
    g.globalAlpha = 1; g.fillStyle = neb; g.fillRect(wx, wy, ww, wh);
    const pr = Math.min(W, H) * 0.09, px = wx + ww * 0.14, py = wy + wh * 0.72;
    const pg = g.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
    pg.addColorStop(0, '#a8d8ff'); pg.addColorStop(0.6, '#2c4aa8'); pg.addColorStop(1, '#0a1240');
    g.fillStyle = pg; g.beginPath(); g.arc(px, py, pr, 0, TAU); g.fill();
    // shutters slide open during the opening animation
    const open = ease((t - 0.6) / 1.8);
    if (open < 1) {
      g.fillStyle = '#1a1e33';
      g.fillRect(wx, wy, (ww / 2) * (1 - open), wh); g.fillRect(wx + ww / 2 + (ww / 2) * open, wy, (ww / 2) * (1 - open), wh);
      g.fillStyle = 'rgba(54,226,255,.6)'; g.fillRect(wx + (ww / 2) * (1 - open) - 2, wy, 2, wh); g.fillRect(wx + ww / 2 + (ww / 2) * open, wy, 2, wh);
    }
    g.restore();
    // window frame + struts
    g.strokeStyle = '#7d85ad'; g.lineWidth = 6;
    g.beginPath(); if (g.roundRect) g.roundRect(wx, wy, ww, wh, 34); else g.rect(wx, wy, ww, wh); g.stroke();
    g.strokeStyle = 'rgba(125,133,173,.75)'; g.lineWidth = 4;
    for (const k of [1 / 3, 2 / 3]) { g.beginPath(); g.moveTo(wx + ww * k, wy); g.lineTo(wx + ww * k, wy + wh); g.stroke(); }
    g.beginPath(); g.moveTo(wx, wy + wh * 0.62); g.lineTo(wx + ww, wy + wh * 0.62); g.stroke();
    // ---- the deck
    const fy = wy + wh;
    const floor = g.createLinearGradient(0, fy, 0, H);
    floor.addColorStop(0, '#252b48'); floor.addColorStop(1, '#090b18');
    g.fillStyle = floor; g.fillRect(0, fy, W, H - fy);
    g.fillStyle = 'rgba(54,226,255,.5)'; g.fillRect(0, fy, W, 2);
    const refl = g.createRadialGradient(gx, fy + 30, 0, gx, fy + 30, W * 0.3);
    refl.addColorStop(0, 'rgba(255,170,220,.12)'); refl.addColorStop(1, 'rgba(255,170,220,0)');
    g.fillStyle = refl; g.fillRect(0, fy, W, H - fy);
    g.strokeStyle = 'rgba(140,155,205,.12)'; g.lineWidth = 1;
    for (let i = -10; i <= 10; i++) { g.beginPath(); g.moveTo(W / 2 + i * 40, fy); g.lineTo(W / 2 + i * 160, H); g.stroke(); }
    g.strokeStyle = '#5b6288'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, fy + 14); g.lineTo(W, fy + 14); g.stroke();
    for (let x = 20; x < W; x += 90) { g.beginPath(); g.moveTo(x, fy + 14); g.lineTo(x, fy + 4); g.stroke(); }
    for (const side of [0, 1]) {
      const x = side ? W - 26 : 0;
      g.fillStyle = '#141830'; g.fillRect(x, 0, 26, H);
      g.fillStyle = `rgba(54,226,255,${0.35 + Math.sin(t * 1.4 + side) * 0.15})`; g.fillRect(side ? x + 4 : x + 18, H * 0.1, 3, H * 0.6);
    }
    for (const d of this.dust) {
      d.y -= d.v / 60; if (d.y < -0.02) { d.y = 1.02; d.x = Math.random(); }
      g.globalAlpha = 0.25 + Math.sin(t + d.p) * 0.2; g.fillStyle = '#cfe8ff';
      g.beginPath(); g.arc(d.x * W + Math.sin(t * 0.5 + d.p) * 10, d.y * H, d.s, 0, TAU); g.fill();
    }
    g.globalAlpha = 1;
    if (t < 1.2) { g.fillStyle = `rgba(1,2,9,${1 - t / 1.2})`; g.fillRect(0, 0, W, H); }
    // ---- the two of them arrive and stand together
    const sc = Math.max(1.5, Math.min(3.8, H / 210, W / 175));
    const lunaIn = ease((t - 3) / 1.4), boltIn = ease((t - 3.5) / 1.6);
    const mid = W >= 900 ? Math.min(W * 0.42, W - 460 - 60 * sc) : W * 0.5;
    const standY = fy + Math.min(60, (H - fy) * 0.5);
    const lx = mid - 40 * sc, lyy = standY - 24 * sc - (1 - lunaIn) * H * 0.6;
    const bx = mid + 36 * sc + (1 - boltIn) * W * 0.6, byy = standY - 20 * sc;
    const look = t > 7 && Math.sin(t * 0.45) > 0.55;
    if (lunaIn > 0) {
      g.save(); g.globalCompositeOperation = 'lighter'; lunaThruster(g, lx, lyy, { t, moving: lunaIn < 1 }); g.restore();
      drawLuna(g, lx, lyy, { t, scale: sc, face: 1, mood: look ? 'love' : 'normal', color: this.game.cfg.playerAccentColor });
    }
    if (boltIn > 0) drawBolt(g, bx, byy, { t, scale: sc, face: -1, moving: boltIn < 1, mood: look ? 'love' : 'normal' });
    if (look) heart(g, mid, standY - 66 * sc + Math.sin(t * 3) * 6, 2.4, '#ff6fb5');
    requestAnimationFrame(this._loop);
  }

  destroy() {
    removeEventListener('keydown', this._skip);
    this.node.remove();
  }
}

// ------------------------------------------------------------------ overlay helpers
function overlay(root, cls, html) {
  const node = el(`<div class="screen ${cls}"><div class="screen-panel">${html}</div></div>`);
  root.appendChild(node);
  requestAnimationFrame(() => node.classList.add('in'));
  return node;
}
function closeOverlay(node) { node.classList.remove('in'); node.classList.add('out'); setTimeout(() => node.remove(), 260); }

export function confirmBox(root, title, text, yes = 'Yes', no = 'Cancel') {
  return new Promise((res) => {
    const n = overlay(root, 'confirm', `<h2>${esc(title)}</h2><p>${esc(text)}</p>
      <div class="row"><button class="menu-btn" data-v="0">${esc(no)}</button><button class="menu-btn danger" data-v="1">${esc(yes)}</button></div>`);
    n.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => { audio.sfx('click'); closeOverlay(n); res(b.dataset.v === '1'); }));
    n.querySelector('button').focus();
  });
}

// ------------------------------------------------------------------ birthday intro
export function birthdayIntro(root, cfg) {
  return new Promise((res) => {
    const n = overlay(root, 'transmission', `
      <div class="tx-head"><span class="tx-dot"></span> INCOMING TRANSMISSION · PRIORITY: HEART</div>
      <div class="tx-body">
        <p class="tx-line" data-t="> Recipient: ${esc(cfg.herName)}"></p>
        <p class="tx-line" data-t="> Date: ${esc(cfg.birthdayDate || 'today')}"></p>
        <p class="tx-line big" data-t="Happy Birthday."></p>
        <p class="tx-line" data-t="Somewhere far away, a little ship called ${esc(cfg.shipName)} is drifting with its lights off. Inside it is every memory worth keeping."></p>
        <p class="tx-line" data-t="It needs a pilot. It needs you."></p>
      </div>
      <button class="menu-btn primary tx-go hidden">Accept the mission</button>`);
    let skip = false;
    const lines = [...n.querySelectorAll('.tx-line')];
    const go = n.querySelector('.tx-go');
    const onSkip = () => { skip = true; cur?.skip(); };
    let cur = null;
    n.addEventListener('pointerdown', (e) => { if (e.target !== go) onSkip(); });
    const key = (e) => { if (e.key !== 'Tab') onSkip(); };
    addEventListener('keydown', key);
    (async () => {
      for (const l of lines) {
        const text = l.dataset.t;
        if (skip) { l.textContent = text; continue; }
        cur = typewriter(l, text, 40, () => audio.sfx('type'));
        await cur.promise;
        await wait(skip ? 0 : 320);
      }
      go.classList.remove('hidden'); go.focus();
    })();
    go.addEventListener('click', () => { removeEventListener('keydown', key); audio.sfx('start'); closeOverlay(n); res(); });
  });
}

// ------------------------------------------------------------------ characters
export function characterIntro(root, cfg) {
  return new Promise((res) => {
    const n = overlay(root, 'chars', `
      <h2 class="screen-title">YOUR CREW</h2>
      <div class="char-grid">
        <article class="char-card">
          <canvas class="char-face" width="150" height="150"></canvas>
          <div class="char-tag">YOU · PLAYER</div>
          <h3>${esc(cfg.playerRobotName)}</h3>
          <p>A sleek hover-bot with a curious heart. Floats where others can't, reads every screen, and never gives up on a memory.</p>
          <ul><li>Moves: <b>WASD / Arrows</b> or drag on touch</li><li>Interact: <b>E</b> or <b>USE</b></li></ul>
        </article>
        <article class="char-card bolt">
          <canvas class="char-face" width="150" height="150"></canvas>
          <div class="char-tag">COMPANION</div>
          <h3>${esc(cfg.companionRobotName)}</h3>
          <p>A tough little repair-bot with an old TV for a head and a lot of feelings. Follows you everywhere and gives hints when you're stuck.</p>
          <ul><li>Ask for a hint: <b>H</b></li><li>Say hi: walk up and press <b>E</b></li></ul>
        </article>
      </div>
      <button class="menu-btn primary">Continue</button>`);
    const [a, b] = n.querySelectorAll('.char-face');
    const s1 = portrait(a, 'luna', { scale: 3.3, color: cfg.playerAccentColor, mood: (t) => (t % 6 > 4.6 ? 'happy' : 'normal') });
    const s2 = portrait(b, 'bolt', { scale: 2.6, mood: (t) => (t % 5 > 3.8 ? 'happy' : 'normal') });
    const btn = n.querySelector('button');
    btn.focus();
    btn.addEventListener('click', () => { s1(); s2(); audio.sfx('click'); closeOverlay(n); res(); });
  });
}

// ------------------------------------------------------------------ difficulty
export function difficultySelect(root, current = 'hard') {
  return new Promise((res) => {
    const opts = ['normal', 'hard', 'insane'];
    const n = overlay(root, 'diffsel', `
      <h2 class="screen-title">SELECT DIFFICULTY</h2>
      <p class="screen-lead">Difficulty changes the actual missions — timers, attempts, puzzle rules and how the ship's security behaves. It's locked for the whole journey.</p>
      <div class="diff-grid" role="radiogroup">
        ${opts.map((d) => `<button class="diff-card ${d}" role="radio" data-d="${d}" aria-checked="${d === current}">
          <span class="diff-name">${DIFFICULTY[d].label}${d === 'hard' ? ' <em>RECOMMENDED</em>' : ''}</span>
          <span class="diff-blurb">${DIFFICULTY[d].blurb}</span>
          <ul>${DIFFICULTY[d].details.map((x) => `<li>${x}</li>`).join('')}</ul>
        </button>`).join('')}
      </div>
      <button class="menu-btn primary diff-go">Launch</button>`);
    let pick = current;
    const cards = [...n.querySelectorAll('.diff-card')];
    const sel = (d) => { pick = d; cards.forEach((c) => c.setAttribute('aria-checked', String(c.dataset.d === d))); audio.sfx('click'); };
    cards.forEach((c) => c.addEventListener('click', () => sel(c.dataset.d)));
    cards.find((c) => c.dataset.d === current)?.focus();
    n.querySelector('.diff-go').addEventListener('click', () => { audio.sfx('start'); closeOverlay(n); res(pick); });
  });
}

// ------------------------------------------------------------------ settings
export function settingsScreen(root, game) {
  return new Promise((res) => {
    const s = game.settings;
    const n = overlay(root, 'settings', `
      <h2 class="screen-title">SETTINGS</h2>
      <div class="set-list">
        <label class="set-row"><span>Music</span><input type="checkbox" data-k="musicOn" ${s.musicOn ? 'checked' : ''}><input type="range" min="0" max="100" data-k="musicVol" value="${Math.round(s.musicVol * 100)}" aria-label="Music volume"></label>
        <label class="set-row"><span>Sound effects</span><input type="checkbox" data-k="sfxOn" ${s.sfxOn ? 'checked' : ''}><input type="range" min="0" max="100" data-k="sfxVol" value="${Math.round(s.sfxVol * 100)}" aria-label="Sound effects volume"></label>
        <label class="set-row"><span>Screen shake</span><input type="checkbox" data-k="shake" ${s.shake ? 'checked' : ''}></label>
        <label class="set-row"><span>Show control guide</span><input type="checkbox" data-k="showControls" ${s.showControls ? 'checked' : ''}></label>
        <div class="set-row"><span>Difficulty</span><b class="set-diff">${game.save?.started ? DIFFICULTY[game.save.difficulty].label + ' (locked for this journey)' : 'Chosen when you start'}</b></div>
      </div>
      <div class="controls-guide">
        <h3>CONTROLS</h3>
        <div class="cg"><kbd>W A S D</kbd>/<kbd>Arrows</kbd> Move</div>
        <div class="cg"><kbd>E</kbd> Interact · read · use console</div>
        <div class="cg"><kbd>M</kbd> Ship map</div>
        <div class="cg"><kbd>H</kbd> Ask ${esc(game.cfg.companionRobotName)} for a hint</div>
        <div class="cg"><kbd>Tab</kbd> Memory Archive</div>
        <div class="cg"><kbd>Esc</kbd> Pause</div>
        <div class="cg touch">📱 Drag on the left side to move · USE / MAP / ? / ❚❚ buttons</div>
      </div>
      <div class="row">
        ${game.save?.started ? '<button class="menu-btn danger set-reset">Erase all progress</button>' : ''}
        <button class="menu-btn primary set-done">Done</button>
      </div>`);
    n.querySelectorAll('input').forEach((inp) => inp.addEventListener('input', () => {
      const k = inp.dataset.k;
      game.updateSettings({ [k]: inp.type === 'checkbox' ? inp.checked : inp.value / 100 });
      if (inp.type === 'checkbox') audio.sfx('click');
    }));
    n.querySelector('.set-reset')?.addEventListener('click', async () => {
      if (await confirmBox(root, 'Erase progress?', 'This deletes every unlocked memory, score and achievement on this device.', 'Erase')) { game.eraseProgress(); closeOverlay(n); res(); }
    });
    n.querySelector('.set-done').addEventListener('click', () => { audio.sfx('click'); closeOverlay(n); res(); });
    n.querySelector('.set-done').focus();
  });
}

export function creditsScreen(root, cfg) {
  return new Promise((res) => {
    const n = overlay(root, 'credits', `
      <h2 class="screen-title">CREDITS</h2>
      <canvas class="cred-face" width="260" height="120"></canvas>
      <dl class="cred">
        <dt>A gift from</dt><dd>${esc(cfg.fromName || '—')}</dd>
        <dt>Starring</dt><dd>${esc(cfg.playerRobotName)} &amp; ${esc(cfg.companionRobotName)}</dd>
        <dt>Ship</dt><dd>${esc(cfg.shipName)}</dd>
        <dt>Music &amp; sound</dt><dd>Original, synthesized live in your browser</dd>
        <dt>Art</dt><dd>Original characters &amp; ship, drawn in code</dd>
      </dl>
      <p class="cred-note">${esc(cfg.credits || '')}</p>
      <button class="menu-btn primary">Back</button>`);
    const stop = portrait(n.querySelector('.cred-face'), 'both', { scale: 1.7, mood: 'love', color: cfg.playerAccentColor });
    const b = n.querySelector('button'); b.focus();
    b.addEventListener('click', () => { stop(); audio.sfx('click'); closeOverlay(n); res(); });
  });
}

export function levelSelect(root, maxLevel = 8) {
  return new Promise((res) => {
    const n = overlay(root, 'levelsel', `<h2 class="screen-title">LEVEL SELECT · DEV</h2>
      <div class="lvl-grid">${LEVELS.map((l) => `<button class="menu-btn" data-l="${l.index}">${l.index} · ${esc(l.name)}</button>`).join('')}</div>
      <button class="menu-btn lvl-back">Back</button>`);
    n.querySelectorAll('[data-l]').forEach((b) => b.addEventListener('click', () => { closeOverlay(n); res(+b.dataset.l); }));
    n.querySelector('.lvl-back').addEventListener('click', () => { closeOverlay(n); res(null); });
  });
}

// ------------------------------------------------------------------ pause
export function pauseMenu(root, game) {
  return new Promise((res) => {
    const n = overlay(root, 'pause', `
      <h2 class="screen-title">PAUSED</h2>
      <div class="pause-info">${esc(game.levelDef.name)} · ${esc(DIFFICULTY[game.save.difficulty].label)}</div>
      <div class="col">
        <button class="menu-btn primary" data-a="resume">Resume</button>
        <button class="menu-btn" data-a="archive">Memory Archive</button>
        <button class="menu-btn" data-a="settings">Settings &amp; Controls</button>
        <button class="menu-btn" data-a="restart">Restart level</button>
        <button class="menu-btn" data-a="menu">Exit to main menu</button>
      </div>`);
    const done = (a) => { closeOverlay(n); removeEventListener('keydown', key, true); res(a); };
    const key = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); done('resume'); } };
    addEventListener('keydown', key, true);
    n.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => { audio.sfx('click'); done(b.dataset.a); }));
    n.querySelector('[data-a="resume"]').focus();
  });
}

export function failureScreen(root, reason) {
  return new Promise((res) => {
    audio.sfx('powerdown');
    const n = overlay(root, 'failure', `
      <div class="fail-glitch">SYSTEM FAILURE</div>
      <p>${esc(reason)}</p>
      <p class="muted">Energy depleted. Rebooting this level from its start.</p>
      <button class="menu-btn primary">Reboot</button>`);
    const b = n.querySelector('button'); setTimeout(() => b.focus(), 200);
    b.addEventListener('click', () => { audio.sfx('start'); closeOverlay(n); res(); });
  });
}

export function mapOverlay(root, game) {
  const n = overlay(root, 'mapview', `
    <h2 class="screen-title">${esc(game.cfg.shipName)} · SHIP MAP</h2>
    <canvas class="map-canvas"></canvas>
    <div class="map-legend"><span><i class="lg-you"></i>You</span><span><i class="lg-obj"></i>Mission</span><span><i class="lg-done"></i>Done</span><span><i class="lg-clue"></i>Clue</span><span><i class="lg-ev"></i>Evidence</span><span><i class="lg-lock"></i>Locked door</span></div>
    <button class="menu-btn">Close (M)</button>`);
  const cv = n.querySelector('.map-canvas');
  let raf = 0;
  const draw = () => {
    const w = cv.clientWidth, h = cv.clientHeight, dpr = Math.min(devicePixelRatio || 1, 2);
    if (cv.width !== w * dpr) { cv.width = w * dpr; cv.height = h * dpr; }
    const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    game.world.t += 0.016;
    game.world.drawMap(c, w, h, { full: true });
    raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);
  const close = () => { cancelAnimationFrame(raf); closeOverlay(n); };
  n.querySelector('button').addEventListener('click', () => game.toggleMap());
  return { close };
}
