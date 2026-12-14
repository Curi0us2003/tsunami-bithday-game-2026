(() => {
  'use strict';
  const CFG = window.BIRTHDAY || {};
  const MEMORIES = CFG.memories || [];
  const HER = CFG.herRobotName || 'Luna';
  const HIM = CFG.myRobotName || 'Bolt';
  const TAU = Math.PI * 2;
  const $ = (s) => document.querySelector(s);
  const canvas = $('#game');
  const ctx = canvas.getContext('2d');

  // ================================================================
  //  Difficulty presets (config.js -> difficulty)
  // ================================================================
  const DIFFS = {
    easy: {
      vision: 460, darkMul: 0.5, sentryLevel: 0, sentryMul: 0.8, cone: 140, alertTime: 0.9,
      lasers: false, laserOn: 0.8, huntDuringTasks: false, timeScale: 0,
      wires: 4, wireStrict: false,
      calRounds: 3, calW0: 0.24, calShrink: 0.04, calSpeed: 0.55, calUp: 0.1, calStrict: false, calWobble: false,
      simonLen: 4, simonGap: 650, simonStrict: false,
      dlTime: 5, dlTol: 0.18, dlDrift: 0.3, dlDecay: 0,
      keyTries: 99, keyShuffle: false,
      hearts: 8, decoys: 0, heartSpeed: 200,
    },
    normal: {
      vision: 330, darkMul: 0.85, sentryLevel: 1, sentryMul: 0.85, cone: 165, alertTime: 0.6,
      lasers: true, laserOn: 1.0, huntDuringTasks: false, timeScale: 1.5,
      wires: 5, wireStrict: false,
      calRounds: 4, calW0: 0.2, calShrink: 0.03, calSpeed: 0.6, calUp: 0.12, calStrict: false, calWobble: false,
      simonLen: 6, simonGap: 550, simonStrict: false,
      dlTime: 8, dlTol: 0.1, dlDrift: 0.6, dlDecay: 0.03,
      keyTries: 3, keyShuffle: false,
      hearts: 10, decoys: 3, heartSpeed: 260,
    },
    hard: {
      vision: 250, darkMul: 1, sentryLevel: 2, sentryMul: 1, cone: 190, alertTime: 0.35,
      lasers: true, laserOn: 1.4, huntDuringTasks: true, timeScale: 1,
      wires: 6, wireStrict: true,
      calRounds: 5, calW0: 0.17, calShrink: 0.022, calSpeed: 0.6, calUp: 0.12, calStrict: true, calWobble: true,
      simonLen: 8, simonGap: 450, simonStrict: true,
      dlTime: 10, dlTol: 0.07, dlDrift: 0.9, dlDecay: 0.06,
      keyTries: 3, keyShuffle: true,
      hearts: 12, decoys: 5, heartSpeed: 330,
    },
  };
  const D = DIFFS[String(CFG.difficulty || 'hard').toLowerCase()] || DIFFS.hard;
  const TASK_TIME = { wires: 25, calibrate: 50, simon: 90, download: 45, keypad: 35, hearts: 30 };
  const LASER_PERIOD = 3;

  // ================================================================
  //  Levels
  // ================================================================
  const LEVELS = [
    {
      name: 'Deck 1 · Cargo Bay', sub: 'Sneak past security and restore 2 memory chips.',
      dark: 0.55, speedMul: 0.9, coneMul: 0.9, lampColor: '255,200,140',
      spawn: { x: 200, y: 420 },
      rooms: [
        { name: 'Dock', x: 80, y: 300, w: 320, h: 240, base: '#3a4057' },
        { name: 'Cargo A', x: 560, y: 80, w: 380, h: 280, base: '#4a4536' },
        { name: 'Cargo B', x: 560, y: 520, w: 380, h: 280, base: '#4a4536' },
        { name: 'Lift', x: 1100, y: 300, w: 240, h: 240, base: '#2f4a4a' },
      ],
      halls: [{ x: 400, y: 390, w: 700, h: 60 }, { x: 710, y: 360, w: 80, h: 160 }],
      props: [
        { k: 'console', x: 100, y: 316, w: 90, h: 34 },
        { k: 'crate', x: 310, y: 470, w: 56, h: 56 },
        { k: 'crate', x: 590, y: 110, w: 60, h: 60 }, { k: 'crateM', x: 658, y: 112, w: 44, h: 44 },
        { k: 'crate', x: 860, y: 270, w: 60, h: 60 }, { k: 'crateM', x: 590, y: 290, w: 50, h: 50 },
        { k: 'barrel', x: 880, y: 130, r: 20 }, { k: 'barrel', x: 900, y: 185, r: 18, color: '#b33939' },
        { k: 'crate', x: 590, y: 540, w: 60, h: 60 }, { k: 'crate', x: 590, y: 710, w: 70, h: 70 },
        { k: 'crateM', x: 668, y: 740, w: 44, h: 44 },
        { k: 'barrel', x: 870, y: 570, r: 20 }, { k: 'barrel', x: 910, y: 615, r: 18, color: '#b33939' },
      ],
      tasks: [
        { id: 'wires', name: 'Fix the Wiring', x: 760, y: 112 },
        { id: 'hearts', name: 'Collect Lost Hearts', x: 820, y: 770 },
      ],
      exit: { x: 1250, y: 360, w: 80, h: 120 },
      sentries: [
        { tier: 1, route: [{ x: 750, y: 220 }, { x: 750, y: 660 }] },
        { tier: 2, route: [{ x: 470, y: 420 }, { x: 1040, y: 420 }] },
      ],
      lasers: [],
      sparks: [{ x: 430, y: 394 }],
    },
    {
      name: 'Deck 2 · Reactor Core', sub: 'Hotter. Darker. More drones. Mind the laser gate.',
      dark: 0.75, speedMul: 1, coneMul: 1, lampColor: '120,220,255',
      spawn: { x: 180, y: 520 },
      rooms: [
        { name: 'Lift', x: 80, y: 420, w: 240, h: 200, base: '#2f4a4a' },
        { name: 'Reactor', x: 520, y: 330, w: 440, h: 380, base: '#3b3346' },
        { name: 'Coolant', x: 560, y: 60, w: 360, h: 180, base: '#2c4658' },
        { name: 'Control', x: 1160, y: 400, w: 300, h: 240, base: '#36405a' },
        { name: 'Pumps', x: 560, y: 840, w: 360, h: 180, base: '#3d4436' },
      ],
      halls: [
        { x: 320, y: 490, w: 200, h: 60 }, { x: 710, y: 240, w: 60, h: 90 },
        { x: 960, y: 490, w: 200, h: 60 }, { x: 710, y: 710, w: 60, h: 130 },
      ],
      props: [
        { k: 'core', x: 740, y: 520, r: 70 },
        { k: 'tank', x: 610, y: 110, r: 28 }, { k: 'tank', x: 610, y: 190, r: 26 },
        { k: 'console', x: 1200, y: 404, w: 90, h: 34 }, { k: 'console', x: 1200, y: 600, w: 90, h: 34 },
        { k: 'pump', x: 590, y: 860, w: 70, h: 56 }, { k: 'pump', x: 590, y: 950, w: 70, h: 56 },
        { k: 'barrel', x: 890, y: 880, r: 18, color: '#2f8f5b' },
        { k: 'crateM', x: 540, y: 350, w: 44, h: 44 }, { k: 'crateM', x: 900, y: 650, w: 44, h: 44 },
      ],
      tasks: [
        { id: 'calibrate', name: 'Calibrate the Reactor Heart', x: 850, y: 92 },
        { id: 'simon', name: 'Run a Systems Scan', x: 850, y: 990 },
      ],
      exit: { x: 1360, y: 460, w: 80, h: 120 },
      sentries: [
        { tier: 1, route: [{ x: 600, y: 400 }, { x: 880, y: 400 }, { x: 880, y: 640 }, { x: 600, y: 640 }] },
        { tier: 2, route: [{ x: 680, y: 150 }, { x: 880, y: 150 }] },
        { tier: 2, route: [{ x: 740, y: 930 }, { x: 880, y: 930 }] },
      ],
      lasers: [{ x: 420, y1: 490, y2: 550, off: 0 }],
      sparks: [{ x: 962, y: 496 }, { x: 744, y: 334 }],
    },
    {
      name: 'Deck 3 · The Bridge', sub: `${HIM} is waiting on the Bridge. Lasers and the elite guard stand in the way.`,
      dark: 0.9, speedMul: 1.1, coneMul: 1.1, flicker: true, lampColor: '255,120,160',
      spawn: { x: 170, y: 520 },
      rooms: [
        { name: 'Lift', x: 80, y: 420, w: 220, h: 200, base: '#2f4a4a' },
        { name: 'Observatory', x: 480, y: 100, w: 340, h: 260, base: '#28304a', window: true },
        { name: 'Archive', x: 860, y: 650, w: 320, h: 240, base: '#3a3446' },
        { name: 'Bridge', x: 1200, y: 300, w: 400, h: 420, base: '#2e3a52', window: true },
      ],
      halls: [{ x: 300, y: 490, w: 900, h: 60 }, { x: 620, y: 360, w: 60, h: 130 }, { x: 980, y: 550, w: 60, h: 100 }],
      props: [
        { k: 'telescope', x: 560, y: 180, r: 30 },
        { k: 'console', x: 720, y: 116, w: 90, h: 34 },
        { k: 'shelf', x: 880, y: 670, w: 24, h: 150 }, { k: 'shelf', x: 1136, y: 670, w: 24, h: 120 },
        { k: 'console', x: 1340, y: 316, w: 120, h: 34 },
        { k: 'chair', x: 1330, y: 600, r: 18 }, { k: 'chair', x: 1430, y: 600, r: 18 },
      ],
      tasks: [
        { id: 'download', name: 'Download Old Messages', x: 640, y: 132 },
        { id: 'keypad', name: 'Enter the Secret Course', x: 1060, y: 858 },
      ],
      final: { x: 1500, y: 510 },
      sentries: [
        { tier: 1, route: [{ x: 1280, y: 400 }, { x: 1540, y: 400 }, { x: 1540, y: 660 }, { x: 1280, y: 660 }] },
        { tier: 1, route: [{ x: 540, y: 280 }, { x: 780, y: 280 }] },
        { tier: 2, route: [{ x: 940, y: 740 }, { x: 1100, y: 740 }] },
      ],
      lasers: [{ x: 450, y1: 490, y2: 550, off: 0 }, { x: 840, y1: 490, y2: 550, off: 1 }, { x: 1120, y1: 490, y2: 550, off: 2 }],
      sparks: [{ x: 700, y: 494 }, { x: 1196, y: 500 }],
    },
  ];
  const ALL_TASKS = LEVELS.flatMap((l) => l.tasks);
  const R = 15;
  const USE_RANGE = 75;

  // ================================================================
  //  Save / load
  // ================================================================
  const SAVE_KEY = 'bday-mission-v2';
  function loadSave() {
    try {
      const v = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (v && Array.isArray(v.done)) return { level: Math.min(LEVELS.length - 1, Math.max(0, v.level | 0)), done: v.done.filter((id) => ALL_TASKS.some((t) => t.id === id)) };
    } catch (e) {}
    return { level: 0, done: [] };
  }
  function persist() { try { localStorage.setItem(SAVE_KEY, JSON.stringify({ level: state.level, done: state.done })); } catch (e) {} }

  const saved = loadSave();
  const state = {
    level: saved.level, done: saved.done,
    player: { x: 0, y: 0, face: 1, moving: false, vx: 0, vy: 0 },
    paused: true, inTask: false, near: null,
    flash: 0, grace: 0, danger: 0, shake: 0,
    caught: 0, playTime: 0, cutscene: null, notice: null, finished: false,
  };
  let clock = 0;

  // level runtime
  let LV, WALK = [], OB_R = [], OB_C = [], MAP = null, sentries = [], lasers = [], lamps = [], blinkers = [];
  const cam = { x: 0, y: 0 };
  const parts = [];

  // ================================================================
  //  Canvas + light map
  // ================================================================
  let W = 0, H = 0, DPR = 1, SCALE = 1;
  const LM = document.createElement('canvas');
  const lctx = LM.getContext('2d');
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * DPR; canvas.height = H * DPR;
    canvas.style.width = W + 'px'; canvas.style.height = H + 'px';
    SCALE = Math.max(0.6, Math.min(1.25, Math.min(W, H) / 600));
    LM.width = Math.ceil(W / 2); LM.height = Math.ceil(H / 2);
  }
  window.addEventListener('resize', resize);
  resize();

  const STARS = Array.from({ length: 260 }, () => ({
    x: Math.random() * 3000, y: Math.random() * 3000, z: 0.1 + Math.random() * 0.4,
    s: Math.random() * 1.6 + 0.3, tw: Math.random() * 6, c: Math.random() < 0.15 ? '#ffd6e8' : '#fff',
  }));

  // ================================================================
  //  Input
  // ================================================================
  const keys = new Set();
  window.addEventListener('keydown', (e) => {
    if (state.paused) { if (e.key === 'Escape' && state.inTask) closeTask(); return; }
    keys.add(e.key.toLowerCase());
    if (['e', ' ', 'enter'].includes(e.key.toLowerCase())) { e.preventDefault(); tryUse(); }
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  const joy = { active: false, id: null, sx: 0, sy: 0, dx: 0, dy: 0 };
  canvas.addEventListener('pointerdown', (e) => {
    if (state.paused) return;
    const w = screenToWorld(e.clientX, e.clientY);
    const t = state.near;
    if (t && Math.hypot(w.x - t.x, w.y - t.y) < 45) { tryUse(); return; }
    if (e.pointerType === 'mouse') return;
    joy.active = true; joy.id = e.pointerId; joy.sx = e.clientX; joy.sy = e.clientY; joy.dx = joy.dy = 0;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!joy.active || e.pointerId !== joy.id) return;
    let dx = e.clientX - joy.sx, dy = e.clientY - joy.sy;
    const d = Math.hypot(dx, dy), max = 50;
    if (d > max) { dx = dx / d * max; dy = dy / d * max; }
    joy.dx = dx / max; joy.dy = dy / max;
  });
  const endJoy = (e) => { if (e.pointerId === joy.id) { joy.active = false; joy.dx = joy.dy = 0; } };
  canvas.addEventListener('pointerup', endJoy);
  canvas.addEventListener('pointercancel', endJoy);

  // ================================================================
  //  Sound
  // ================================================================
  let actx = null;
  function beep(freq = 660, dur = 0.12, type = 'sine', vol = 0.07, delay = 0) {
    try {
      actx = actx || new (window.AudioContext || window.webkitAudioContext)();
      const t0 = actx.currentTime + delay;
      const o = actx.createOscillator(), g = actx.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      o.connect(g).connect(actx.destination);
      o.start(t0); o.stop(t0 + dur);
    } catch (e) {}
  }
  const chime = () => [523, 659, 784, 1046].forEach((f, i) => beep(f, 0.3, 'triangle', 0.07, i * 0.11));
  const buzz = () => beep(140, 0.25, 'square', 0.05);
  const alarm = () => [880, 660, 880, 660].forEach((f, i) => beep(f, 0.12, 'square', 0.04, i * 0.13));
  const zap = () => { beep(1200, 0.1, 'sawtooth', 0.05); beep(300, 0.3, 'sawtooth', 0.06, 0.08); };

  // ================================================================
  //  Helpers
  // ================================================================
  function rng(seed) {
    return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function rr(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r);
    c.closePath();
  }
  function heart(c, x, y, s, color) {
    c.save(); c.translate(x, y); c.scale(s, s);
    c.beginPath(); c.moveTo(0, 3);
    c.bezierCurveTo(-6, -2, -3, -7, 0, -3.5); c.bezierCurveTo(3, -7, 6, -2, 0, 3);
    c.fillStyle = color; c.fill(); c.restore();
  }
  function glow(c, x, y, r, rgb, a) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(1, `rgba(${rgb},0)`);
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  const wrapA = (a) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a; };
  function emit(o) { if (parts.length < 500) parts.push(Object.assign({ life: 0, max: 1, vx: 0, vy: 0, size: 2, rgb: '255,255,255', glow: false, heart: false }, o)); }

  // ================================================================
  //  Collision
  // ================================================================
  function walkable(x, y, r = R) {
    const pts = [[x - r, y - r], [x + r, y - r], [x - r, y + r], [x + r, y + r]];
    if (!pts.every(([px, py]) => WALK.some((w) => px >= w.x && px <= w.x + w.w && py >= w.y && py <= w.y + w.h))) return false;
    for (const o of OB_R) if (x + r > o.x && x - r < o.x + o.w && y + r > o.y && y - r < o.y + o.h) return false;
    for (const c of OB_C) if (Math.hypot(x - c.x, y - c.y) < c.r + r * 0.9) return false;
    return true;
  }
  function clearLine(ax, ay, bx, by) {
    const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 12);
    for (let i = 1; i < n; i++) { const k = i / n; if (!walkable(ax + (bx - ax) * k, ay + (by - ay) * k, 3)) return false; }
    return true;
  }
  function moveToward(o, tx, ty, speed, dt) {
    const dx = tx - o.x, dy = ty - o.y, d = Math.hypot(dx, dy);
    if (d < 0.5) return 0;
    const step = Math.min(d, speed * dt), ux = dx / d * step, uy = dy / d * step;
    const ox = o.x, oy = o.y;
    if (walkable(o.x + ux, o.y, 14)) o.x += ux;
    if (walkable(o.x, o.y + uy, 14)) o.y += uy;
    return Math.hypot(o.x - ox, o.y - oy);
  }

  // ================================================================
  //  Pre-rendered map layer
  // ================================================================
  const MAP_RES = 1.5;
  function buildMap(L) {
    const rooms = L.rooms, all = [...L.rooms, ...L.halls];
    let mw = 0, mh = 0;
    for (const r of all) { mw = Math.max(mw, r.x + r.w); mh = Math.max(mh, r.y + r.h); }
    mw += 80; mh += 80;
    const c = document.createElement('canvas');
    c.width = Math.ceil(mw * MAP_RES); c.height = Math.ceil(mh * MAP_RES);
    const g = c.getContext('2d');
    g.scale(MAP_RES, MAP_RES);
    const rand = rng(LEVELS.indexOf(L) * 999 + 7);
    blinkers = [];

    // hull layers
    g.fillStyle = '#07080f';
    for (const r of all) { rr(g, r.x - 20, r.y - 54, r.w + 40, r.h + 74, 20); g.fill(); }
    for (const r of all) {
      const gr = g.createLinearGradient(0, r.y - 50, 0, r.y + r.h + 16);
      gr.addColorStop(0, '#9aa1c0'); gr.addColorStop(0.5, '#5d6383'); gr.addColorStop(1, '#3b3f58');
      g.fillStyle = gr; rr(g, r.x - 16, r.y - 50, r.w + 32, r.h + 66, 16); g.fill();
    }
    g.fillStyle = '#12142a';
    for (const r of all) { rr(g, r.x - 8, r.y - 42, r.w + 16, r.h + 50, 10); g.fill(); }
    // back wall faces
    for (const r of all) {
      const y0 = r.y - 36;
      const gr = g.createLinearGradient(0, y0, 0, r.y);
      gr.addColorStop(0, '#6a7298'); gr.addColorStop(0.7, '#454b6e'); gr.addColorStop(1, '#2c3049');
      g.fillStyle = gr; g.fillRect(r.x, y0, r.w, 36);
      g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(r.x, y0, r.w, 3);
      for (let x = r.x + 46; x < r.x + r.w - 10; x += 64) {
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y0 + 3, 2, 33);
        g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x + 2, y0 + 3, 1, 33);
      }
      // pipe
      g.fillStyle = '#7b829f'; g.fillRect(r.x, y0 + 8, r.w, 5);
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(r.x, y0 + 8, r.w, 1);
      // vents
      for (let x = r.x + 20; x < r.x + r.w - 40; x += 150 + rand() * 80) {
        g.fillStyle = '#1b1e33'; rr(g, x, y0 + 18, 28, 12, 2); g.fill();
        g.strokeStyle = 'rgba(255,255,255,.12)'; g.lineWidth = 1;
        for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(x + 3, y0 + 20.5 + i * 2.5); g.lineTo(x + 25, y0 + 20.5 + i * 2.5); g.stroke(); }
      }
    }
    // windows into space
    for (const r of rooms) if (r.window) {
      const wx = r.x + 60, ww = r.w - 120, wy = r.y - 32;
      g.fillStyle = '#02030a'; rr(g, wx, wy, ww, 26, 5); g.fill();
      for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,255,255,${0.4 + rand() * 0.6})`; g.fillRect(wx + 4 + rand() * (ww - 8), wy + 3 + rand() * 20, 1.5, 1.5); }
      const pg = g.createRadialGradient(wx + ww * 0.75, wy + 30, 2, wx + ww * 0.75, wy + 30, 40);
      pg.addColorStop(0, '#ff9ec7'); pg.addColorStop(0.5, '#7a4bd1'); pg.addColorStop(1, 'rgba(40,20,80,0)');
      g.fillStyle = pg; g.fillRect(wx, wy, ww, 26);
      g.strokeStyle = '#9aa1c0'; g.lineWidth = 2; rr(g, wx, wy, ww, 26, 5); g.stroke();
    }

    // hall floors (grating)
    for (const h of L.halls) {
      g.fillStyle = '#262a3e'; g.fillRect(h.x, h.y, h.w, h.h);
      g.save(); g.beginPath(); g.rect(h.x, h.y, h.w, h.h); g.clip();
      g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2;
      for (let i = -h.h; i < h.w + h.h; i += 8) { g.beginPath(); g.moveTo(h.x + i, h.y); g.lineTo(h.x + i + h.h, h.y + h.h); g.stroke(); }
      g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 1;
      for (let i = -h.h; i < h.w + h.h; i += 8) { g.beginPath(); g.moveTo(h.x + i + 1, h.y); g.lineTo(h.x + i + 1 + h.h, h.y + h.h); g.stroke(); }
      // hazard edges
      const stripe = (x, y, w, hh) => {
        g.save(); g.beginPath(); g.rect(x, y, w, hh); g.clip();
        g.fillStyle = '#1a1a1a'; g.fillRect(x, y, w, hh);
        g.fillStyle = '#e0b228';
        for (let i = -20; i < Math.max(w, hh) + 20; i += 14) { g.beginPath(); g.moveTo(x + i, y); g.lineTo(x + i + 7, y); g.lineTo(x + i + 7 - 10, y + Math.max(hh, w)); g.lineTo(x + i - 10, y + Math.max(hh, w)); g.fill(); }
        g.restore();
      };
      if (h.w > h.h) { stripe(h.x, h.y, h.w, 6); stripe(h.x, h.y + h.h - 6, h.w, 6); }
      else { stripe(h.x, h.y, 6, h.h); stripe(h.x + h.w - 6, h.y, 6, h.h); }
      g.restore();
    }

    // room floors (metal plates)
    for (const r of rooms) {
      g.fillStyle = r.base; g.fillRect(r.x, r.y, r.w, r.h);
      g.save(); g.beginPath(); g.rect(r.x, r.y, r.w, r.h); g.clip();
      const P = 48;
      for (let x = r.x; x < r.x + r.w; x += P) for (let y = r.y; y < r.y + r.h; y += P) {
        g.fillStyle = `rgba(255,255,255,${rand() * 0.05})`; g.fillRect(x, y, P, P);
        g.fillStyle = 'rgba(255,255,255,.07)'; g.fillRect(x, y, P, 1.5); g.fillRect(x, y, 1.5, P);
        g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + P - 2, P, 2); g.fillRect(x + P - 2, y, 2, P);
        g.fillStyle = 'rgba(0,0,0,.4)';
        for (const [ox, oy] of [[6, 6], [P - 8, 6], [6, P - 8], [P - 8, P - 8]]) { g.beginPath(); g.arc(x + ox, y + oy, 1.6, 0, TAU); g.fill(); }
        if (rand() < 0.08) { // diamond tread plate
          g.fillStyle = 'rgba(255,255,255,.05)';
          for (let i = 6; i < P - 6; i += 7) for (let j = 6; j < P - 6; j += 7) g.fillRect(x + i + ((j / 7) % 2) * 3, y + j, 3, 1.2);
        }
      }
      // grime + wear
      for (let i = 0; i < 10; i++) {
        const gx = r.x + rand() * r.w, gy = r.y + rand() * r.h, gr = 20 + rand() * 50;
        const gg = g.createRadialGradient(gx, gy, 0, gx, gy, gr);
        gg.addColorStop(0, 'rgba(0,0,0,.16)'); gg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = gg; g.fillRect(gx - gr, gy - gr, gr * 2, gr * 2);
      }
      // stencil name
      g.font = '800 26px Orbitron, Fredoka, sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(255,255,255,.07)';
      g.fillText(r.name.toUpperCase(), r.x + r.w / 2, r.y + r.h - 34);
      g.restore();
    }
    // ambient occlusion under back walls + edges
    for (const r of all) {
      const ao = g.createLinearGradient(0, r.y, 0, r.y + 30);
      ao.addColorStop(0, 'rgba(0,0,0,.55)'); ao.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = ao; g.fillRect(r.x, r.y, r.w, 30);
    }
    for (const r of rooms) {
      for (const [x0, dir] of [[r.x, 1], [r.x + r.w, -1]]) {
        const ao = g.createLinearGradient(x0, 0, x0 + dir * 16, 0);
        ao.addColorStop(0, 'rgba(0,0,0,.35)'); ao.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = ao; g.fillRect(dir > 0 ? x0 : x0 - 16, r.y, 16, r.h);
      }
    }
    // props
    for (const p of L.props) drawProp(g, p, rand);
    return { canvas: c, w: mw, h: mh };
  }

  function drawProp(g, p, rand) {
    const S = 'rgba(0,0,0,.4)';
    g.save();
    if (p.w) { g.fillStyle = S; rr(g, p.x + 5, p.y + 8, p.w, p.h, 6); g.fill(); }
    else { g.fillStyle = S; g.beginPath(); g.ellipse(p.x + 5, p.y + 8, p.r, p.r, 0, 0, TAU); g.fill(); }
    g.lineWidth = 2; g.strokeStyle = '#0b0c16';
    switch (p.k) {
      case 'crate': {
        const gr = g.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
        gr.addColorStop(0, '#b98a4f'); gr.addColorStop(1, '#7a5428');
        g.fillStyle = gr; rr(g, p.x, p.y, p.w, p.h, 3); g.fill(); g.stroke();
        g.strokeStyle = '#5a3c1a'; g.lineWidth = 3;
        g.strokeRect(p.x + 5, p.y + 5, p.w - 10, p.h - 10);
        g.beginPath(); g.moveTo(p.x + 5, p.y + 5); g.lineTo(p.x + p.w - 5, p.y + p.h - 5); g.stroke();
        g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(p.x + 2, p.y + 2, p.w - 4, 2);
        break;
      }
      case 'crateM': {
        const gr = g.createLinearGradient(p.x, p.y, p.x + p.w, p.y + p.h);
        gr.addColorStop(0, '#8b97ab'); gr.addColorStop(1, '#4b5568');
        g.fillStyle = gr; rr(g, p.x, p.y, p.w, p.h, 4); g.fill(); g.stroke();
        g.fillStyle = '#e0b228'; g.fillRect(p.x + 4, p.y + p.h / 2 - 4, p.w - 8, 8);
        g.fillStyle = '#1a1a1a';
        for (let i = 0; i < p.w - 8; i += 8) g.fillRect(p.x + 4 + i, p.y + p.h / 2 - 4, 4, 8);
        g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(p.x + 3, p.y + 3, p.w - 6, 2);
        break;
      }
      case 'barrel': {
        const col = p.color || '#3d7a9e';
        const gr = g.createRadialGradient(p.x - p.r * 0.4, p.y - p.r * 0.4, 2, p.x, p.y, p.r);
        gr.addColorStop(0, '#ffffff55'); gr.addColorStop(0.2, col); gr.addColorStop(1, '#111');
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); g.stroke();
        g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2;
        g.beginPath(); g.arc(p.x, p.y, p.r * 0.7, 0, TAU); g.stroke();
        g.fillStyle = 'rgba(0,0,0,.5)'; g.beginPath(); g.arc(p.x + p.r * 0.3, p.y - p.r * 0.2, 2.5, 0, TAU); g.fill();
        break;
      }
      case 'tank': {
        const gr = g.createRadialGradient(p.x - 8, p.y - 8, 2, p.x, p.y, p.r);
        gr.addColorStop(0, '#dfe5f2'); gr.addColorStop(1, '#5a6378');
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); g.stroke();
        for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.fillStyle = '#3a4152'; g.beginPath(); g.arc(p.x + Math.cos(a) * (p.r - 4), p.y + Math.sin(a) * (p.r - 4), 1.8, 0, TAU); g.fill(); }
        g.fillStyle = '#2a7fb8'; g.beginPath(); g.arc(p.x, p.y, p.r * 0.35, 0, TAU); g.fill(); g.stroke();
        blinkers.push({ x: p.x, y: p.y, rgb: '90,200,255', rate: 2, ph: rand() * 6, size: 3 });
        break;
      }
      case 'console': {
        const gr = g.createLinearGradient(0, p.y, 0, p.y + p.h);
        gr.addColorStop(0, '#59627f'); gr.addColorStop(1, '#2e3348');
        g.fillStyle = gr; rr(g, p.x, p.y, p.w, p.h, 5); g.fill(); g.stroke();
        g.fillStyle = '#0a1a28'; rr(g, p.x + 6, p.y + 5, p.w - 12, p.h - 14, 3); g.fill();
        for (let i = 0; i < (p.w - 20) / 6; i++) { g.fillStyle = `rgba(80,200,255,${0.3 + rand() * 0.5})`; const bh = 2 + rand() * (p.h - 20); g.fillRect(p.x + 10 + i * 6, p.y + p.h - 11 - bh, 3, bh); }
        for (let i = 0; i < 3; i++) blinkers.push({ x: p.x + 10 + i * 8, y: p.y + p.h - 5, rgb: ['255,80,80', '80,255,140', '255,210,80'][i], rate: 1 + rand() * 3, ph: rand() * 6, size: 2.5 });
        break;
      }
      case 'core': {
        for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.fillStyle = '#4b5068'; g.save(); g.translate(p.x, p.y); g.rotate(a); g.fillRect(p.r - 6, -6, 26, 12); g.restore(); }
        const gr = g.createRadialGradient(p.x - 20, p.y - 20, 5, p.x, p.y, p.r);
        gr.addColorStop(0, '#c4cbe0'); gr.addColorStop(1, '#40465e');
        g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = '#0d1424'; g.beginPath(); g.arc(p.x, p.y, p.r * 0.62, 0, TAU); g.fill();
        g.strokeStyle = '#e0b228'; g.lineWidth = 4; g.setLineDash([10, 8]);
        g.beginPath(); g.arc(p.x, p.y, p.r * 0.8, 0, TAU); g.stroke(); g.setLineDash([]);
        break;
      }
      case 'pump': {
        g.fillStyle = '#56607a'; rr(g, p.x, p.y, p.w, p.h, 6); g.fill(); g.stroke();
        g.fillStyle = '#7e8aa6'; g.fillRect(p.x + p.w, p.y + p.h / 2 - 5, 30, 10);
        g.fillStyle = '#c0392b'; g.beginPath(); g.arc(p.x + p.w / 2, p.y + p.h / 2, 12, 0, TAU); g.fill(); g.stroke();
        g.strokeStyle = '#7a1f16'; g.lineWidth = 2;
        for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI; g.beginPath(); g.moveTo(p.x + p.w / 2 - Math.cos(a) * 11, p.y + p.h / 2 - Math.sin(a) * 11); g.lineTo(p.x + p.w / 2 + Math.cos(a) * 11, p.y + p.h / 2 + Math.sin(a) * 11); g.stroke(); }
        break;
      }
      case 'telescope': {
        g.fillStyle = '#3c4258'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); g.stroke();
        g.save(); g.translate(p.x, p.y); g.rotate(-0.7);
        const gr = g.createLinearGradient(0, -9, 0, 9); gr.addColorStop(0, '#e8ecf6'); gr.addColorStop(1, '#8a93ad');
        g.fillStyle = gr; rr(g, -10, -9, 56, 18, 6); g.fill(); g.stroke();
        g.fillStyle = '#1b2350'; g.beginPath(); g.arc(46, 0, 8, 0, TAU); g.fill();
        g.restore();
        break;
      }
      case 'shelf': {
        g.fillStyle = '#3a3f55'; rr(g, p.x, p.y, p.w, p.h, 3); g.fill(); g.stroke();
        for (let y = p.y + 4; y < p.y + p.h - 6; y += 9) { g.fillStyle = ['#ff6b9a', '#4dabf7', '#ffd93d', '#69db7c', '#b197fc'][Math.floor(rand() * 5)]; g.fillRect(p.x + 4, y, p.w - 8, 6); }
        break;
      }
      case 'chair': {
        g.fillStyle = '#2b3047'; g.beginPath(); g.arc(p.x, p.y, p.r, 0, TAU); g.fill(); g.stroke();
        g.fillStyle = '#c23b5f'; g.beginPath(); g.arc(p.x, p.y - 2, p.r * 0.7, 0, TAU); g.fill();
        break;
      }
    }
    g.restore();
  }

  // ================================================================
  //  Level loading
  // ================================================================
  function makeSentry(def, i) {
    const r = def.route, a = r[1 % r.length];
    return {
      route: r, i: 1 % r.length, x: r[0].x, y: r[0].y, dir: Math.atan2(a.y - r[0].y, a.x - r[0].x),
      baseDir: 0, mode: 'patrol', alert: 0, lost: 0, wait: 0, stuck: 0, q: 0, lastX: 0, lastY: 0, spin: i * 1.7,
    };
  }
  function resetSentries() { sentries = LV.sentries.filter((s) => D.sentryLevel >= s.tier).map(makeSentry); }

  function loadLevel(i) {
    state.level = i;
    LV = LEVELS[i];
    WALK = [...LV.rooms, ...LV.halls];
    OB_R = LV.props.filter((p) => p.w);
    OB_C = LV.props.filter((p) => p.r);
    MAP = buildMap(LV);
    resetSentries();
    lasers = D.lasers ? LV.lasers : [];
    lamps = LV.rooms.map((r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2, r: Math.max(r.w, r.h) * 0.62, ph: Math.random() * 10 }));
    for (const h of LV.halls) if (h.w > 300) for (let x = h.x + 150; x < h.x + h.w - 100; x += 300) lamps.push({ x, y: h.y + h.h / 2, r: 110, ph: Math.random() * 10 });
    state.player.x = LV.spawn.x; state.player.y = LV.spawn.y;
    cam.x = state.player.x - W / 2 / SCALE; cam.y = state.player.y - H / 2 / SCALE;
    state.caught = 0; state.playTime = 0; state.cutscene = null;
    state.grace = clock + 3;
    parts.length = 0;
    persist();
    renderHud();
  }

  const levelTasksDone = () => LV.tasks.every((t) => state.done.includes(t.id));

  // ================================================================
  //  Update
  // ================================================================
  function update(dt) {
    const p = state.player;
    state.flash = Math.max(0, state.flash - dt * 1.5);
    state.shake = Math.max(0, state.shake - dt * 30);

    if (state.cutscene) { updateCutscene(dt); updateParticles(dt); return; }

    if (!state.paused) {
      state.playTime += dt;
      let dx = 0, dy = 0;
      if (keys.has('arrowleft') || keys.has('a')) dx -= 1;
      if (keys.has('arrowright') || keys.has('d')) dx += 1;
      if (keys.has('arrowup') || keys.has('w')) dy -= 1;
      if (keys.has('arrowdown') || keys.has('s')) dy += 1;
      if (joy.active) { dx += joy.dx; dy += joy.dy; }
      const len = Math.hypot(dx, dy);
      if (len > 1) { dx /= len; dy /= len; }
      // slight acceleration for a weightier feel
      p.vx += (dx * 230 - p.vx) * Math.min(1, dt * 12);
      p.vy += (dy * 230 - p.vy) * Math.min(1, dt * 12);
      p.moving = Math.hypot(p.vx, p.vy) > 20;
      const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt;
      if (walkable(nx, p.y)) p.x = nx; else p.vx = 0;
      if (walkable(p.x, ny)) p.y = ny; else p.vy = 0;
      if (Math.abs(dx) > 0.1) p.face = dx > 0 ? 1 : -1;
      if (p.moving && Math.random() < 0.6) {
        emit({ x: p.x - p.vx * 0.06 + (Math.random() - 0.5) * 6, y: p.y + 12, vx: -p.vx * 0.2 + (Math.random() - 0.5) * 20, vy: 20 + Math.random() * 20, max: 0.4, size: 2 + Math.random() * 2, rgb: '255,120,190', glow: true });
      }
      let best = null, bd = USE_RANGE;
      for (const t of LV.tasks) {
        if (state.done.includes(t.id)) continue;
        const d = Math.hypot(t.x - p.x, t.y - p.y);
        if (d < bd) { bd = d; best = t; }
      }
      state.near = best;
      useBtn.disabled = !best;

      // exit / final
      if (levelTasksDone()) {
        if (LV.exit && p.x > LV.exit.x && p.x < LV.exit.x + LV.exit.w && p.y > LV.exit.y && p.y < LV.exit.y + LV.exit.h) levelComplete();
        if (LV.final && Math.hypot(p.x - LV.final.x, p.y - LV.final.y) < 44) startCutscene();
      } else if (LV.final && Math.hypot(p.x - LV.final.x, p.y - LV.final.y) < 50 && !(update.nag > clock)) {
        update.nag = clock + 3;
        toast(`Finish this deck's tasks first, then ${HIM} can see you 💌`);
      }

      // lasers
      for (const L of lasers) {
        if (laserState(L) === 'on' && Math.abs(p.x - L.x) < R && p.y + R > L.y1 && p.y - R < L.y2 && clock > state.grace) {
          zap(); caught('⚡ Zapped by a laser gate!'); return;
        }
      }
    } else p.moving = false;

    const hunting = !state.paused || (state.inTask && D.huntDuringTasks);
    if (hunting) for (const s of sentries) { if (updateSentry(s, dt)) return; }

    // danger
    let dg = 0;
    for (const s of sentries) {
      const d = Math.hypot(s.x - p.x, s.y - p.y);
      if (s.mode === 'chase') dg = Math.max(dg, 1);
      else dg = Math.max(dg, s.alert * 0.9, d < 260 ? (1 - d / 260) * 0.5 : 0);
    }
    state.danger = hunting ? dg : 0;
    if (state.danger > 0.25) {
      update.beat = (update.beat || 0) - dt;
      if (update.beat <= 0) { beep(70, 0.12, 'sine', 0.25); beep(60, 0.1, 'sine', 0.2, 0.14); update.beat = 1.1 - state.danger * 0.75; }
    }
    taskAlert.classList.toggle('hidden', !(state.inTask && state.danger > 0.4));

    // sparks
    for (const sp of LV.sparks) if (Math.random() < dt * 0.9) {
      for (let i = 0; i < 10; i++) { const a = Math.random() * TAU, v = 40 + Math.random() * 120; emit({ x: sp.x, y: sp.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, max: 0.3 + Math.random() * 0.3, size: 1.5, rgb: '255,210,120', glow: true }); }
    }
    updateParticles(dt);

    // task timer
    if (state.inTask && taskDeadline) {
      const left = taskDeadline - clock;
      timerFill.style.width = Math.max(0, left / taskLimit * 100) + '%';
      timerFill.classList.toggle('low', left < 8);
      if (left <= 0) failTask('⏰ Too slow! Try again');
    }
  }

  function updateParticles(dt) {
    for (let i = parts.length - 1; i >= 0; i--) {
      const q = parts[i];
      q.life += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.96; q.vy *= 0.96;
      if (q.heart) q.vy -= 10 * dt;
      if (q.life > q.max) parts.splice(i, 1);
    }
  }

  function laserState(L) {
    const ph = (clock + L.off) % LASER_PERIOD;
    if (ph < D.laserOn) return 'on';
    if (ph > LASER_PERIOD - 0.6) return 'warn';
    return 'off';
  }

  function turnTo(s, target, rate, dt) {
    const d = wrapA(target - s.dir);
    s.dir = wrapA(s.dir + Math.max(-rate * dt, Math.min(rate * dt, d)));
  }

  function seesPlayer(s) {
    if (clock < state.grace) return false;
    const p = state.player;
    const dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
    if (d < 48) return clearLine(s.x, s.y, p.x, p.y);
    const range = D.cone * LV.coneMul;
    if (d > range) return false;
    if (Math.abs(wrapA(Math.atan2(dy, dx) - s.dir)) > 0.6) return false;
    return clearLine(s.x, s.y, p.x, p.y);
  }

  // returns true if the player got caught
  function updateSentry(s, dt) {
    const p = state.player;
    const sees = seesPlayer(s);
    const pSpeed = 75 * D.sentryMul * LV.speedMul, cSpeed = 190 * D.sentryMul * LV.speedMul;
    s.q = Math.max(0, s.q - dt);
    if (s.mode === 'chase') {
      if (sees) { s.lastX = p.x; s.lastY = p.y; s.lost = 0; } else s.lost += dt;
      const moved = moveToward(s, s.lastX, s.lastY, cSpeed, dt);
      turnTo(s, Math.atan2(s.lastY - s.y, s.lastX - s.x), 9, dt);
      if (!sees) {
        s.stuck = moved < 0.3 ? s.stuck + dt : 0;
        if (s.lost > 2.5 || s.stuck > 1) {
          s.mode = 'return'; s.lost = 0; s.stuck = 0; s.alert = 0; s.q = 1.5;
          let bi = 0, bd = Infinity;
          s.route.forEach((w, i) => { const d = Math.hypot(w.x - s.x, w.y - s.y); if (d < bd && clearLine(s.x, s.y, w.x, w.y)) { bd = d; bi = i; } });
          s.i = bi;
        }
      }
    } else {
      if (sees) {
        s.alert += dt / D.alertTime;
        turnTo(s, Math.atan2(p.y - s.y, p.x - s.x), 6, dt);
        if (s.alert >= 1) { s.mode = 'chase'; s.lastX = p.x; s.lastY = p.y; s.lost = 0; alarm(); }
      } else {
        s.alert = Math.max(0, s.alert - dt * 0.6);
        if (s.mode === 'return') {
          const w = s.route[s.i];
          const moved = moveToward(s, w.x, w.y, pSpeed * 1.4, dt);
          turnTo(s, Math.atan2(w.y - s.y, w.x - s.x), 5, dt);
          s.stuck = moved < 0.3 ? s.stuck + dt : 0;
          if (Math.hypot(w.x - s.x, w.y - s.y) < 3) s.mode = 'patrol';
          if (s.stuck > 1.2) { s.x = s.route[0].x; s.y = s.route[0].y; s.i = 1 % s.route.length; s.mode = 'patrol'; s.stuck = 0; }
        } else if (s.wait > 0) {
          s.wait -= dt;
          turnTo(s, s.baseDir + Math.sin((1 - s.wait) * 4) * 0.9, 4, dt);
        } else {
          const w = s.route[s.i];
          if (Math.hypot(w.x - s.x, w.y - s.y) < 3) {
            s.i = (s.i + 1) % s.route.length;
            const n = s.route[s.i];
            s.baseDir = Math.atan2(n.y - w.y, n.x - w.x);
            s.wait = 1;
          } else {
            moveToward(s, w.x, w.y, pSpeed, dt);
            turnTo(s, Math.atan2(w.y - s.y, w.x - s.x), 5, dt);
          }
        }
      }
    }
    if (clock > state.grace && Math.hypot(p.x - s.x, p.y - s.y) < 26) { caught('🚨 A security drone caught you!'); return true; }
    return false;
  }

  function caught(msg) {
    if (state.inTask) {
      if (cleanup) { cleanup(); cleanup = null; }
      activeTask = null; state.inTask = false; taskDeadline = 0;
      $('#task-modal').classList.add('hidden');
      state.paused = false;
    }
    beep(500, 0.15, 'sawtooth', 0.06); beep(300, 0.2, 'sawtooth', 0.06, 0.12); beep(160, 0.35, 'sawtooth', 0.06, 0.26);
    const p = state.player;
    for (let i = 0; i < 30; i++) { const a = Math.random() * TAU, v = 60 + Math.random() * 160; emit({ x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, max: 0.6, size: 2.5, rgb: '255,80,120', glow: true }); }
    state.flash = 1; state.shake = 14; state.caught++;
    state.grace = clock + 2.5;
    p.x = LV.spawn.x; p.y = LV.spawn.y; p.vx = p.vy = 0;
    keys.clear(); joy.active = false;
    resetSentries();
    toast(msg + ' Back to the lift.', 'bad');
    renderHud();
  }

  // ================================================================
  //  Level complete + cutscene
  // ================================================================
  function levelComplete() {
    state.paused = true; keys.clear(); joy.active = false;
    beep(392, 0.2, 'triangle', 0.07); beep(523, 0.2, 'triangle', 0.07, 0.15); beep(784, 0.4, 'triangle', 0.07, 0.3);
    const t = Math.round(state.playTime), mm = Math.floor(t / 60), ss = String(t % 60).padStart(2, '0');
    const stars = state.caught === 0 ? 3 : state.caught <= 2 ? 2 : 1;
    $('#lvl-title').textContent = `${LV.name.split('·')[0].trim()} cleared!`;
    $('#lvl-stats').innerHTML = `<div><b>${mm}:${ss}</b><span>time</span></div><div><b>${state.caught}</b><span>times caught</span></div><div><b>${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</b><span>rating</span></div>`;
    const next = LEVELS[state.level + 1];
    $('#lvl-next').textContent = next ? `Next: ${next.name}` : '';
    $('#level-modal').classList.remove('hidden');
  }
  $('#lvl-continue').addEventListener('click', () => {
    $('#level-modal').classList.add('hidden');
    loadLevel(Math.min(LEVELS.length - 1, state.level + 1));
    showBanner();
    state.paused = false;
  });

  function startCutscene() {
    state.paused = true; keys.clear(); joy.active = false;
    state.cutscene = { t: 0 };
    sentries = [];
    [523, 659, 784, 1046, 1318].forEach((f, i) => beep(f, 0.5, 'triangle', 0.06, i * 0.18));
  }
  function updateCutscene(dt) {
    const c = state.cutscene, p = state.player, f = LV.final;
    c.t += dt;
    const tx = f.x - 34, ty = f.y;
    p.x += (tx - p.x) * Math.min(1, dt * 3); p.y += (ty - p.y) * Math.min(1, dt * 3);
    p.face = 1; p.moving = false;
    if (c.t > 0.8 && Math.random() < dt * 8) emit({ x: f.x - 17 + (Math.random() - 0.5) * 30, y: f.y - 30, vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 30, max: 2, size: 0.9 + Math.random() * 0.8, heart: true, rgb: '255,95,162' });
    if (c.t > 4 && !state.finished) { state.finished = true; showFinale(); }
  }

  // ================================================================
  //  Drawing: characters
  // ================================================================
  function drawLuna(c, x, y, face, t, mood) {
    const col = CFG.playerColor || '#ff5fa2';
    const hov = Math.sin(t * 3) * 3;
    c.save(); c.translate(x, y);
    c.fillStyle = `rgba(0,0,0,${0.38 - hov * 0.03})`;
    c.beginPath(); c.ellipse(0, 18, 13 - hov * 0.5, 4.5, 0, 0, TAU); c.fill();
    c.translate(0, -8 + hov);
    c.lineWidth = 2; c.strokeStyle = '#141428';
    // ear antennas
    for (const s of [-1, 1]) {
      c.strokeStyle = '#c9cde6'; c.lineWidth = 2.5;
      c.beginPath(); c.moveTo(s * 7, -12); c.quadraticCurveTo(s * 12, -22, s * 15, -24); c.stroke();
      c.fillStyle = col; c.beginPath(); c.arc(s * 15, -25, 3.5, 0, TAU); c.fill();
    }
    // fins
    c.fillStyle = col; c.strokeStyle = '#141428'; c.lineWidth = 2;
    c.beginPath(); c.ellipse(-17, 3, 4.5, 9, -0.35, 0, TAU); c.fill(); c.stroke();
    c.beginPath(); c.ellipse(17, 3, 4.5, 9, 0.35, 0, TAU); c.fill(); c.stroke();
    // glossy body
    const g = c.createRadialGradient(-6, -7, 2, 0, 0, 18);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#e6e9f6'); g.addColorStop(1, '#8f95b6');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 16, 0, TAU); c.fill(); c.stroke();
    c.strokeStyle = col; c.lineWidth = 3;
    c.beginPath(); c.arc(0, 0, 12.5, 0.2 * Math.PI, 0.8 * Math.PI); c.stroke();
    // face screen
    const fx = face * 2;
    c.fillStyle = '#0a0d1f'; rr(c, -11 + fx, -10, 22, 12, 5); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1; c.stroke();
    if (mood === 'love') {
      heart(c, -5 + fx, -4, 0.75, col); heart(c, 5 + fx, -4, 0.75, col);
    } else {
      c.fillStyle = '#7df9ff';
      const blink = (t % 4) > 3.85;
      if (blink) { c.fillRect(-7 + fx, -4.5, 5, 1.5); c.fillRect(2 + fx, -4.5, 5, 1.5); }
      else { rr(c, -7 + fx, -7.5, 5, 6, 2); c.fill(); rr(c, 2 + fx, -7.5, 5, 6, 2); c.fill(); }
    }
    c.fillStyle = 'rgba(255,255,255,.75)';
    c.beginPath(); c.ellipse(-7, -11, 3.5, 2, -0.6, 0, TAU); c.fill();
    c.restore();
  }

  function drawBolt(c, x, y, t, mood) {
    c.save(); c.translate(x, y);
    c.fillStyle = 'rgba(0,0,0,.38)'; c.beginPath(); c.ellipse(0, 22, 16, 5, 0, 0, TAU); c.fill();
    const bob = Math.abs(Math.sin(t * 2.5)) * 1.5;
    c.lineWidth = 2; c.strokeStyle = '#141428';
    // wheel
    c.fillStyle = '#1c1d26'; rr(c, -10, 10, 20, 12, 5); c.fill(); c.stroke();
    c.fillStyle = '#555a6e'; c.beginPath(); c.arc(0, 16, 3.5, 0, TAU); c.fill();
    c.translate(0, -bob);
    // arms
    c.strokeStyle = '#8a90a8'; c.lineWidth = 3;
    c.beginPath(); c.moveTo(-14, 2); c.lineTo(-20, 8 + Math.sin(t * 3) * 2); c.moveTo(14, 2); c.lineTo(20, mood === 'love' ? -6 + Math.sin(t * 10) * 4 : 8); c.stroke();
    c.fillStyle = '#c9cde0'; c.beginPath(); c.arc(-20, 9 + Math.sin(t * 3) * 2, 3, 0, TAU); c.arc(20, mood === 'love' ? -6 + Math.sin(t * 10) * 4 : 9, 3, 0, TAU); c.fill();
    // body
    c.strokeStyle = '#141428'; c.lineWidth = 2;
    const g = c.createLinearGradient(-14, -6, 14, 14);
    g.addColorStop(0, '#ffc06b'); g.addColorStop(0.5, '#e08a2e'); g.addColorStop(1, '#8f4f17');
    c.fillStyle = g; rr(c, -14, -6, 28, 20, 4); c.fill(); c.stroke();
    c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(-10, 6, 20, 4);
    c.fillStyle = '#ff4757'; c.beginPath(); c.arc(-7, 0, 2, 0, TAU); c.fill();
    c.fillStyle = '#2ed573'; c.beginPath(); c.arc(-1, 0, 2, 0, TAU); c.fill();
    // neck
    c.fillStyle = '#6b7088'; c.fillRect(-3, -12, 6, 7);
    // CRT head
    const hg = c.createLinearGradient(0, -36, 0, -12);
    hg.addColorStop(0, '#e4e7f2'); hg.addColorStop(1, '#9aa0b8');
    c.fillStyle = hg; rr(c, -15, -36, 30, 24, 6); c.fill(); c.stroke();
    c.fillStyle = '#082414'; rr(c, -11, -32, 22, 16, 4); c.fill();
    if (mood === 'love') { heart(c, -5, -25, 0.7, '#ff5fa2'); heart(c, 5, -25, 0.7, '#ff5fa2'); }
    else {
      c.fillStyle = '#39ff88';
      c.fillRect(-7, -28, 3, 4); c.fillRect(4, -28, 3, 4);
      c.fillRect(-5, -21, 10, 1.5); c.fillRect(-6, -22, 1.5, 1.5); c.fillRect(4.5, -22, 1.5, 1.5);
    }
    c.fillStyle = 'rgba(255,255,255,.15)'; c.fillRect(-10, -31, 20, 3);
    // antenna
    c.strokeStyle = '#8a90a8'; c.lineWidth = 2;
    c.beginPath(); c.moveTo(9, -36); c.lineTo(12, -46); c.stroke();
    c.fillStyle = Math.sin(t * 5) > 0 ? '#ff4757' : '#ffd93d';
    c.beginPath(); c.arc(12, -47, 2.5, 0, TAU); c.fill();
    c.restore();
  }

  function drawSentry(c, s, t) {
    const col = s.mode === 'chase' ? '#ff2340' : s.alert > 0 ? '#ff9f1a' : '#ffd23f';
    c.save(); c.translate(s.x, s.y);
    c.fillStyle = 'rgba(0,0,0,.35)'; c.beginPath(); c.ellipse(4, 26, 16, 5, 0, 0, TAU); c.fill();
    c.translate(0, -6 + Math.sin(t * 4 + s.spin) * 2);
    c.lineWidth = 2; c.strokeStyle = '#0b0c14';
    // rotors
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
    // lens toward facing
    const lx = Math.cos(s.dir) * 5, ly = Math.sin(s.dir) * 5;
    c.fillStyle = '#0b0c14'; c.beginPath(); c.arc(lx, ly, 7, 0, TAU); c.fill();
    c.fillStyle = col; c.beginPath(); c.arc(lx, ly, 4.5, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(lx - 1.5, ly - 1.5, 1.3, 0, TAU); c.fill();
    c.restore();
  }

  function drawStation(t, time) {
    const done = state.done.includes(t.id), near = state.near === t;
    ctx.save(); ctx.translate(t.x, t.y);
    ctx.fillStyle = 'rgba(0,0,0,.4)'; rr(ctx, -27, -15, 60, 40, 6); ctx.fill();
    const g = ctx.createLinearGradient(0, -20, 0, 20);
    g.addColorStop(0, '#6b7394'); g.addColorStop(1, '#2d3149');
    ctx.fillStyle = g; rr(ctx, -30, -20, 60, 40, 6); ctx.fill();
    ctx.strokeStyle = '#0b0c16'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = done ? '#0f3a26' : '#0b1626'; rr(ctx, -22, -14, 44, 22, 3); ctx.fill();
    ctx.fillStyle = done ? 'rgba(75,224,138,.25)' : 'rgba(255,217,61,.15)';
    for (let y = -13; y < 8; y += 3) ctx.fillRect(-21, y, 42, 1);
    ctx.fillStyle = done ? '#4be08a' : '#ffd93d';
    ctx.font = '700 15px Orbitron, Fredoka, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(done ? '✓' : '!', 0, -3);
    ctx.lineWidth = near ? 3 : 2;
    ctx.strokeStyle = done ? '#4be08a' : `rgba(255,217,61,${0.55 + Math.sin(time * 5) * 0.4})`;
    rr(ctx, -34, -24, 68, 48, 9); ctx.stroke();
    ctx.restore();
  }

  function drawExit(time) {
    const e = LV.exit; if (!e) return;
    const ready = levelTasksDone();
    ctx.save();
    ctx.fillStyle = '#14172a'; rr(ctx, e.x, e.y, e.w, e.h, 8); ctx.fill();
    ctx.strokeStyle = ready ? '#4be08a' : '#ff4d6d'; ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = ready ? `rgba(75,224,138,${0.5 + Math.sin(time * 6) * 0.4})` : 'rgba(255,77,109,.35)';
    ctx.lineWidth = 4;
    const off = ready ? (time * 40) % 24 : 0;
    ctx.save(); ctx.beginPath(); ctx.rect(e.x, e.y, e.w, e.h); ctx.clip();
    for (let y = e.y + e.h + 24 - off; y > e.y - 24; y -= 24) {
      ctx.beginPath(); ctx.moveTo(e.x + 18, y); ctx.lineTo(e.x + e.w / 2, y - 12); ctx.lineTo(e.x + e.w - 18, y); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = ready ? '#4be08a' : '#ff4d6d';
    ctx.font = '700 11px Orbitron, Fredoka, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(ready ? 'LIFT ▲' : 'LOCKED', e.x + e.w / 2, e.y - 8);
    ctx.restore();
  }

  function drawLaserPosts() {
    for (const L of lasers) {
      for (const y of [L.y1 - 2, L.y2 + 2]) {
        ctx.fillStyle = '#2a2d3e'; rr(ctx, L.x - 7, y - 6, 14, 12, 3); ctx.fill();
        ctx.strokeStyle = '#0b0c14'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = laserState(L) === 'off' ? '#5a2030' : '#ff2340';
        ctx.beginPath(); ctx.arc(L.x, y, 3, 0, TAU); ctx.fill();
      }
    }
  }

  // ================================================================
  //  Main draw
  // ================================================================
  function camera() { return cam; }
  function screenToWorld(sx, sy) { return { x: sx / SCALE + cam.x, y: sy / SCALE + cam.y }; }
  const wx2s = (x) => (x - cam.x) * SCALE, wy2s = (y) => (y - cam.y) * SCALE;

  function draw(time, dt) {
    const p = state.player;
    // smooth camera + shake
    const tx = p.x - W / 2 / SCALE, ty = p.y - H / 2 / SCALE;
    cam.x += (tx - cam.x) * Math.min(1, dt * 7); cam.y += (ty - cam.y) * Math.min(1, dt * 7);
    const shx = (Math.random() - 0.5) * state.shake, shy = (Math.random() - 0.5) * state.shake;

    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    // space backdrop
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#060814'); bg.addColorStop(1, '#0d0718');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    const neb = ctx.createRadialGradient(W * 0.8, H * 0.2, 10, W * 0.8, H * 0.2, Math.max(W, H) * 0.6);
    neb.addColorStop(0, 'rgba(120,60,180,.18)'); neb.addColorStop(1, 'rgba(120,60,180,0)');
    ctx.fillStyle = neb; ctx.fillRect(0, 0, W, H);
    for (const s of STARS) {
      const x = ((s.x - cam.x * s.z) % W + W) % W, y = ((s.y - cam.y * s.z) % H + H) % H;
      ctx.globalAlpha = 0.35 + Math.sin(time * 2 + s.tw) * 0.3;
      ctx.fillStyle = s.c; ctx.fillRect(x, y, s.s, s.s);
    }
    ctx.globalAlpha = 1;

    // ---- world ----
    ctx.save();
    ctx.translate(shx, shy);
    ctx.scale(SCALE, SCALE);
    ctx.translate(-cam.x, -cam.y);
    ctx.drawImage(MAP.canvas, 0, 0, MAP.w, MAP.h);
    drawExit(time);
    drawLaserPosts();
    for (const t of LV.tasks) drawStation(t, time);

    const blinkP = clock < state.grace && Math.floor(clock * 10) % 2 === 0;
    const actors = [{ y: p.y, f: () => { ctx.globalAlpha = blinkP ? 0.35 : 1; drawLuna(ctx, p.x, p.y, p.face, time, state.cutscene ? 'love' : null); ctx.globalAlpha = 1; } }];
    for (const s of sentries) actors.push({ y: s.y + 10, f: () => drawSentry(ctx, s, time) });
    if (LV.final) actors.push({ y: LV.final.y, f: () => drawBolt(ctx, LV.final.x, LV.final.y, time, state.cutscene ? 'love' : null) });
    actors.sort((a, b) => a.y - b.y).forEach((a) => a.f());

    for (const q of parts) if (!q.glow) {
      const a = 1 - q.life / q.max;
      if (q.heart) { ctx.globalAlpha = a; heart(ctx, q.x, q.y, q.size * 2, `rgb(${q.rgb})`); ctx.globalAlpha = 1; }
    }
    ctx.restore();

    // ---- lighting ----
    const dark = LV.dark * D.darkMul * (state.cutscene ? Math.max(0.2, 1 - state.cutscene.t * 0.3) : 1);
    const k = 0.5;
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, LM.width, LM.height);
    lctx.fillStyle = `rgba(2,3,12,${dark})`; lctx.fillRect(0, 0, LM.width, LM.height);
    lctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, r, a) => {
      const sx = (wx2s(x) + shx) * k, sy = (wy2s(y) + shy) * k, rr2 = r * SCALE * k;
      const g = lctx.createRadialGradient(sx, sy, 0, sx, sy, rr2);
      g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(0.5, `rgba(0,0,0,${a * 0.7})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g; lctx.beginPath(); lctx.arc(sx, sy, rr2, 0, TAU); lctx.fill();
    };
    hole(p.x, p.y, D.vision, 1);
    for (const l of lamps) {
      let a = 0.55;
      if (LV.flicker) { const f = Math.sin(time * 13 + l.ph) * Math.sin(time * 7.3 + l.ph * 2); a *= f > 0.6 ? 0.25 : 1; }
      hole(l.x, l.y, l.r, a);
    }
    for (const t of LV.tasks) hole(t.x, t.y, 80, 0.6);
    if (LV.exit && levelTasksDone()) hole(LV.exit.x + LV.exit.w / 2, LV.exit.y + LV.exit.h / 2, 120, 0.8);
    if (LV.final) hole(LV.final.x, LV.final.y, 110, 0.7);
    // drone flashlight cones light up the dark
    for (const s of sentries) {
      const range = D.cone * LV.coneMul;
      const sx = (wx2s(s.x) + shx) * k, sy = (wy2s(s.y) + shy) * k, rr2 = range * SCALE * k;
      const g = lctx.createRadialGradient(sx, sy, 0, sx, sy, rr2);
      g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      lctx.fillStyle = g; lctx.beginPath(); lctx.moveTo(sx, sy); lctx.arc(sx, sy, rr2, s.dir - 0.6, s.dir + 0.6); lctx.closePath(); lctx.fill();
      hole(s.x, s.y, 40, 0.6);
    }
    ctx.drawImage(LM, 0, 0, W, H);

    // ---- additive glows ----
    ctx.save();
    ctx.translate(shx, shy); ctx.scale(SCALE, SCALE); ctx.translate(-cam.x, -cam.y);
    ctx.globalCompositeOperation = 'lighter';
    for (const l of lamps) glow(ctx, l.x, l.y, l.r * 0.7, LV.lampColor, 0.06);
    for (const t of LV.tasks) glow(ctx, t.x, t.y, 60, state.done.includes(t.id) ? '75,224,138' : '255,217,61', 0.18 + Math.sin(time * 5) * 0.06);
    if (LV.exit) glow(ctx, LV.exit.x + LV.exit.w / 2, LV.exit.y + LV.exit.h / 2, 80, levelTasksDone() ? '75,224,138' : '255,77,109', 0.15);
    const core = LV.props.find((q) => q.k === 'core');
    if (core) { glow(ctx, core.x, core.y, core.r * 0.9, '80,220,255', 0.45 + Math.sin(time * 3) * 0.15); glow(ctx, core.x, core.y, core.r * 2.2, '80,220,255', 0.12); }
    for (const b of blinkers) if (Math.sin(time * b.rate + b.ph) > 0) { ctx.fillStyle = `rgba(${b.rgb},1)`; ctx.beginPath(); ctx.arc(b.x, b.y, b.size * 0.6, 0, TAU); ctx.fill(); glow(ctx, b.x, b.y, b.size * 4, b.rgb, 0.5); }
    for (const L of lasers) {
      const st = laserState(L);
      if (st === 'on') {
        ctx.strokeStyle = 'rgba(255,40,70,.9)'; ctx.lineWidth = 3 + Math.random() * 1.5;
        ctx.beginPath(); ctx.moveTo(L.x, L.y1); ctx.lineTo(L.x, L.y2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255,40,70,.25)'; ctx.lineWidth = 14;
        ctx.beginPath(); ctx.moveTo(L.x, L.y1); ctx.lineTo(L.x, L.y2); ctx.stroke();
        glow(ctx, L.x, (L.y1 + L.y2) / 2, 50, '255,40,70', 0.2);
      } else if (st === 'warn' && Math.sin(time * 40) > 0) {
        ctx.strokeStyle = 'rgba(255,40,70,.35)'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(L.x, L.y1); ctx.lineTo(L.x, L.y2); ctx.stroke();
      }
    }
    for (const s of sentries) {
      const range = D.cone * LV.coneMul;
      const rgb = s.mode === 'chase' ? '255,35,64' : s.alert > 0 ? '255,159,26' : '255,230,140';
      ctx.save();
      ctx.beginPath(); for (const w of WALK) ctx.rect(w.x, w.y, w.w, w.h); ctx.clip();
      const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, range);
      g.addColorStop(0, `rgba(${rgb},.28)`); g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(s.x, s.y); ctx.arc(s.x, s.y, range, s.dir - 0.6, s.dir + 0.6); ctx.closePath(); ctx.fill();
      ctx.restore();
      glow(ctx, s.x + Math.cos(s.dir) * 5, s.y - 6 + Math.sin(s.dir) * 5, 18, rgb, 0.6);
    }
    glow(ctx, p.x, p.y + 6, 26, '255,95,162', p.moving ? 0.35 : 0.2);
    if (LV.final) glow(ctx, LV.final.x + 12, LV.final.y - 47, 12, '255,210,80', 0.5);
    for (const q of parts) if (q.glow) { const a = 1 - q.life / q.max; glow(ctx, q.x, q.y, q.size * 3, q.rgb, a * 0.9); }
    ctx.globalCompositeOperation = 'source-over';

    // labels on top of lighting
    for (const s of sentries) {
      let icon = null;
      if (s.mode === 'chase') icon = ['!', '#ff2340'];
      else if (s.alert > 0.05) icon = ['!', '#ff9f1a'];
      else if (s.q > 0) icon = ['?', '#ffd23f'];
      if (icon) {
        ctx.font = '900 20px Orbitron, Fredoka, sans-serif'; ctx.textAlign = 'center';
        ctx.lineWidth = 4; ctx.strokeStyle = '#0b0c14'; ctx.strokeText(icon[0], s.x, s.y - 30);
        ctx.fillStyle = icon[1]; ctx.fillText(icon[0], s.x, s.y - 30);
        if (s.mode !== 'chase' && s.alert > 0.05) {
          ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(s.x - 14, s.y - 26, 28, 4);
          ctx.fillStyle = '#ff9f1a'; ctx.fillRect(s.x - 14, s.y - 26, 28 * Math.min(1, s.alert), 4);
        }
      }
    }
    if (state.near && !state.paused) {
      const t = state.near;
      ctx.font = '600 13px Fredoka, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const w = ctx.measureText(t.name).width + 18;
      ctx.fillStyle = 'rgba(8,10,24,.85)'; rr(ctx, t.x - w / 2, t.y - 54, w, 22, 11); ctx.fill();
      ctx.strokeStyle = 'rgba(255,217,61,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fillText(t.name, t.x, t.y - 43);
    }
    if (LV.final && !state.cutscene) {
      ctx.font = '700 12px Orbitron, Fredoka, sans-serif'; ctx.textAlign = 'center';
      ctx.fillStyle = '#ffd6e8'; ctx.fillText(HIM, LV.final.x, LV.final.y - 62);
    }
    ctx.restore();

    // ---- screen-space overlays ----
    const vg = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    if (state.danger > 0) {
      const a = state.danger * (0.3 + Math.sin(time * 10) * 0.12);
      const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.3, W / 2, H / 2, Math.max(W, H) * 0.7);
      g.addColorStop(0, 'rgba(255,0,40,0)'); g.addColorStop(1, `rgba(255,0,40,${a})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    if (state.flash > 0) { ctx.fillStyle = `rgba(255,30,60,${state.flash * 0.55})`; ctx.fillRect(0, 0, W, H); }

    if (!state.paused) drawArrows(time);
    if (!state.paused || state.inTask) drawMinimap(time);

    if (joy.active) {
      ctx.globalAlpha = 0.3; ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(joy.sx, joy.sy, 50, 0, TAU); ctx.fill();
      ctx.globalAlpha = 0.7;
      ctx.beginPath(); ctx.arc(joy.sx + joy.dx * 50, joy.sy + joy.dy * 50, 22, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function drawArrows() {
    const p = state.player, psx = wx2s(p.x), psy = wy2s(p.y);
    const targets = LV.tasks.filter((t) => !state.done.includes(t.id)).map((t) => [t.x, t.y, '#ffd93d']);
    if (levelTasksDone()) {
      if (LV.exit) targets.push([LV.exit.x + LV.exit.w / 2, LV.exit.y + LV.exit.h / 2, '#4be08a']);
      if (LV.final) targets.push([LV.final.x, LV.final.y, '#ff5fa2']);
    }
    const m = 34;
    for (const [x, y, col] of targets) {
      const sx = wx2s(x), sy = wy2s(y);
      if (Math.hypot(sx - psx, sy - psy) < D.vision * SCALE * 0.6) continue;
      const ang = Math.atan2(sy - psy, sx - psx);
      const kk = Math.min((W / 2 - m) / Math.abs(Math.cos(ang) || 1e-6), (H / 2 - m) / Math.abs(Math.sin(ang) || 1e-6));
      let ax = W / 2 + Math.cos(ang) * kk, ay = H / 2 + Math.sin(ang) * kk;
      // keep arrows clear of the minimap (top-right) and USE button (bottom-right)
      const mmW = Math.min(170, W * 0.3) + 30;
      if (ax > W - mmW && ay < 58 + MAP.h * (mmW - 30) / MAP.w + 24) ay = 58 + MAP.h * (mmW - 30) / MAP.w + 24;
      if (ax > W - 130 && ay > H - 130) ax = W - 130;
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(ang);
      ctx.fillStyle = col; ctx.strokeStyle = '#0b0c14'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-8, -10); ctx.lineTo(-4, 0); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  function drawMinimap(time) {
    const mw = Math.min(170, W * 0.3), sc = mw / MAP.w, mh = MAP.h * sc;
    const x0 = W - mw - 12, y0 = 58;
    ctx.save();
    ctx.fillStyle = 'rgba(8,10,24,.78)'; rr(ctx, x0 - 6, y0 - 6, mw + 12, mh + 12, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(120,130,190,.5)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = 'rgba(140,150,200,.35)';
    for (const r of WALK) ctx.fillRect(x0 + r.x * sc, y0 + r.y * sc, r.w * sc, r.h * sc);
    for (const t of LV.tasks) {
      ctx.fillStyle = state.done.includes(t.id) ? '#4be08a' : '#ffd93d';
      ctx.beginPath(); ctx.arc(x0 + t.x * sc, y0 + t.y * sc, 3, 0, TAU); ctx.fill();
    }
    if (LV.exit) { ctx.fillStyle = levelTasksDone() ? '#4be08a' : '#ff4d6d'; ctx.fillRect(x0 + LV.exit.x * sc, y0 + LV.exit.y * sc, LV.exit.w * sc, LV.exit.h * sc); }
    if (LV.final) { heart(ctx, x0 + LV.final.x * sc, y0 + LV.final.y * sc, 0.9, '#ff5fa2'); }
    if (Math.sin(time * 8) > -0.3) {
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x0 + state.player.x * sc, y0 + state.player.y * sc, 3.5, 0, TAU); ctx.fill();
      ctx.fillStyle = CFG.playerColor || '#ff5fa2'; ctx.beginPath(); ctx.arc(x0 + state.player.x * sc, y0 + state.player.y * sc, 2.2, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    clock += dt;
    update(dt);
    draw(now / 1000, dt);
    requestAnimationFrame(frame);
  }

  // ================================================================
  //  HUD
  // ================================================================
  const useBtn = $('#btn-use');
  const taskAlert = $('#task-alert');
  const timerFill = $('#task-timer');
  useBtn.addEventListener('click', tryUse);
  $('#tasks-toggle').addEventListener('click', () => $('#tasks-panel').classList.toggle('collapsed'));
  if (window.innerWidth < 600) $('#tasks-panel').classList.add('collapsed');

  function renderHud() {
    const n = state.done.length, total = ALL_TASKS.length;
    $('#level-name').textContent = LV.name;
    $('#task-count').textContent = `${n}/${total}`;
    $('#mem-count').textContent = `${Math.min(n, MEMORIES.length)}/${MEMORIES.length}`;
    $('#progress').style.width = (n / total * 100) + '%';
    $('#task-list').innerHTML = LV.tasks.map((t) =>
      `<li class="${state.done.includes(t.id) ? 'done' : ''}">${t.name}</li>`).join('');
    const obj = $('#objective');
    if (!levelTasksDone()) obj.textContent = `Restore ${LV.tasks.length} memory chips on this deck`;
    else if (LV.exit) obj.textContent = '▲ Lift unlocked: get to the green pad!';
    else obj.textContent = `💗 Find ${HIM} on the Bridge!`;
    obj.classList.toggle('go', levelTasksDone());
    $('#caught-count').textContent = state.caught ? `Caught ×${state.caught}` : '';
  }

  function toast(msg, kind) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.toggle('bad', kind === 'bad');
    el.classList.add('show');
    clearTimeout(toast.t);
    toast.t = setTimeout(() => el.classList.remove('show'), 2200);
  }

  function showBanner() {
    const b = $('#banner');
    $('#banner-level').textContent = `LEVEL ${state.level + 1} / ${LEVELS.length}`;
    $('#banner-title').textContent = LV.name.split('·')[1].trim();
    $('#banner-sub').textContent = LV.sub;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
    beep(220, 0.4, 'sawtooth', 0.03); beep(330, 0.5, 'triangle', 0.05, 0.2);
  }

  function setPhoto(wrap, src) {
    wrap.innerHTML = '';
    wrap.classList.add('hidden');
    if (!src) return;
    const img = new Image();
    img.alt = '';
    img.onload = () => wrap.classList.remove('hidden');
    img.src = src;
    wrap.appendChild(img);
  }

  // ================================================================
  //  Tasks
  // ================================================================
  let cleanup = null;
  let activeTask = null;
  let taskDeadline = 0, taskLimit = 0;

  function tryUse() {
    if (state.paused || !state.near) return;
    openTask(state.near);
  }

  function openTask(t) {
    state.paused = true; state.inTask = true; keys.clear(); joy.active = false;
    activeTask = t;
    $('#task-title').textContent = t.name;
    taskLimit = D.timeScale ? TASK_TIME[t.id] * D.timeScale : 0;
    taskDeadline = taskLimit ? clock + taskLimit : 0;
    $('#task-timer-wrap').classList.toggle('hidden', !taskLimit);
    timerFill.style.width = '100%';
    const body = $('#task-body');
    body.innerHTML = '';
    $('#task-modal').classList.remove('hidden');
    cleanup = MINIGAMES[t.id](body, () => completeTask(t)) || null;
  }

  function closeTask() {
    if (cleanup) { cleanup(); cleanup = null; }
    activeTask = null; state.inTask = false; taskDeadline = 0;
    $('#task-modal').classList.add('hidden');
    if ([...document.querySelectorAll('.overlay')].every((o) => o.classList.contains('hidden'))) state.paused = false;
  }

  function failTask(msg) { buzz(); closeTask(); toast(msg, 'bad'); }

  function completeTask(t) {
    if (activeTask !== t) return;
    if (!state.done.includes(t.id)) state.done.push(t.id);
    persist();
    renderHud();
    chime();
    toast('Memory chip restored! ✨');
    activeTask = null; state.inTask = false; taskDeadline = 0;
    if (levelTasksDone()) state.notice = LV.exit ? '▲ The lift is unlocked! Get to the green pad.' : `💗 All chips restored! Go find ${HIM} on the Bridge!`;
    setTimeout(() => {
      if (cleanup) { cleanup(); cleanup = null; }
      $('#task-modal').classList.add('hidden');
      showMemory(state.done.length - 1, true);
    }, 700);
  }

  // ================================================================
  //  Memories
  // ================================================================
  let afterMemory = null;
  function resume() {
    state.paused = false; state.grace = Math.max(state.grace, clock + 1.5);
    if (state.notice) { toast(state.notice); state.notice = null; }
  }
  function showMemory(i, fresh) {
    const m = MEMORIES[i];
    if (!m) { resume(); return; }
    state.paused = true;
    $('#mem-badge').textContent = fresh ? `🔓 Memory ${i + 1} unlocked!` : `Memory ${i + 1}`;
    $('#mem-title').textContent = m.title || '';
    $('#mem-date').textContent = m.date || '';
    $('#mem-text').textContent = m.text || '';
    setPhoto($('#mem-photo-wrap'), m.photo);
    $('#mem-continue').textContent = fresh ? 'Continue Mission' : 'Back';
    afterMemory = fresh ? null : openGallery;
    $('#memory-modal').classList.remove('hidden');
  }
  $('#mem-continue').addEventListener('click', () => {
    $('#memory-modal').classList.add('hidden');
    const next = afterMemory; afterMemory = null;
    if (next) next(); else resume();
  });

  function openGallery() {
    if (state.inTask || state.cutscene) return;
    state.paused = true;
    const n = state.done.length;
    $('#gallery-grid').innerHTML = MEMORIES.map((m, i) => i < n
      ? `<button class="g-item" data-i="${i}"><b>${escapeHtml(m.title || 'Memory ' + (i + 1))}</b>${escapeHtml(m.date || '')}</button>`
      : `<div class="g-item locked"><b>🔒 Memory ${i + 1}</b>Restore a chip to unlock</div>`
    ).join('') + (state.finished ? `<button class="g-item" data-final="1"><b>🎁 Final surprise</b>Open again</button>` : '');
    $('#gallery').classList.remove('hidden');
  }
  $('#btn-memories').addEventListener('click', openGallery);
  $('#gallery-grid').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    $('#gallery').classList.add('hidden');
    if (b.dataset.final) showFinale(); else showMemory(+b.dataset.i, false);
  });
  $('#btn-reset').addEventListener('click', () => {
    if (!confirm('Reset all progress and start again from Deck 1?')) return;
    state.done = []; state.finished = false;
    $('#gallery').classList.add('hidden');
    loadLevel(0); showBanner();
    state.paused = false;
  });

  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', () => {
    if (b.dataset.close === 'task') closeTask();
    else { $('#gallery').classList.add('hidden'); resume(); }
  }));

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  // ================================================================
  //  Finale + confetti
  // ================================================================
  let confettiRun = false;
  function showFinale() {
    state.paused = true;
    $('#final-title').textContent = CFG.finalTitle || 'Happy Birthday!';
    $('#final-text').textContent = CFG.finalMessage || '';
    $('#final-sig').textContent = CFG.fromName ? `— ${CFG.fromName} ♥` : '';
    setPhoto($('#final-photo-wrap'), CFG.finalPhoto);
    $('#finale').classList.remove('hidden');
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => beep(f, 0.35, 'triangle', 0.06, i * 0.15));
    startConfetti();
  }
  $('#btn-replay').addEventListener('click', () => {
    $('#finale').classList.add('hidden');
    confettiRun = false;
    state.cutscene = null;
    resetSentries();
    state.player.x = LV.final.x - 60; state.player.y = LV.final.y + 60;
    resume();
  });

  function startConfetti() {
    const c = $('#confetti'), g = c.getContext('2d');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const colors = ['#ff5fa2', '#ffd93d', '#4dabf7', '#4be08a', '#b197fc', '#fff'];
    const ps = Array.from({ length: 160 }, () => ({
      x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight,
      vx: (Math.random() - 0.5) * 60, vy: 60 + Math.random() * 120,
      r: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 6,
      c: colors[(Math.random() * colors.length) | 0], heart: Math.random() < 0.3, s: 5 + Math.random() * 6,
    }));
    confettiRun = true;
    let prev = performance.now();
    (function tick(now) {
      if (!confettiRun) { g.clearRect(0, 0, c.width, c.height); return; }
      const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
      g.clearRect(0, 0, innerWidth, innerHeight);
      for (const p of ps) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt;
        if (p.y > innerHeight + 20) { p.y = -20; p.x = Math.random() * innerWidth; }
        g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.fillStyle = p.c;
        if (p.heart) { g.font = `${p.s * 2.4}px sans-serif`; g.fillText('♥', 0, 0); }
        else g.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2);
        g.restore();
      }
      requestAnimationFrame(tick);
    })(prev);
  }

  // ================================================================
  //  Mini-games: each gets (body, done) and may return a cleanup fn
  // ================================================================
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };

  const MINIGAMES = {
    wires(body, done) {
      const palette = ['#ff3b5c', '#ff8fab', '#3b8cff', '#5fe3f0', '#ffd93d', '#b197fc'];
      const colors = palette.slice(0, D.wires);
      const n = colors.length;
      const rightOrder = shuffle([...colors.keys()]);
      const NS = 'http://www.w3.org/2000/svg';
      const H2 = 50 + (n - 1) * 46 + 30;
      body.innerHTML = `<p class="hint">Drag each wire to the <b>exact</b> same color.${D.wireStrict ? ' One wrong move and the whole panel resets!' : ''}</p>`;
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('viewBox', `0 0 300 ${H2}`);
      svg.classList.add('wires');
      body.appendChild(svg);
      const el = (tag, attrs, front) => {
        const e = document.createElementNS(NS, tag);
        for (const k in attrs) e.setAttribute(k, attrs[k]);
        front === false ? svg.insertBefore(e, svg.firstChild) : svg.appendChild(e);
        return e;
      };
      const yOf = (i) => 40 + i * 46;
      const rightPos = {};
      colors.forEach((c, i) => {
        el('rect', { x: 0, y: yOf(i) - 7, width: 26, height: 14, fill: c, rx: 3 });
        const ri = rightOrder.indexOf(i);
        rightPos[i] = { x: 270, y: yOf(ri) };
        el('rect', { x: 274, y: yOf(ri) - 7, width: 26, height: 14, fill: c, rx: 3 });
        el('circle', { cx: 270, cy: yOf(ri), r: 9, fill: c, stroke: '#0b0e22', 'stroke-width': 3 });
      });
      const connected = new Map();
      let drag = null;
      const toSvg = (e) => {
        const pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
        return pt.matrixTransform(svg.getScreenCTM().inverse());
      };
      colors.forEach((c, i) => {
        const node = el('circle', { cx: 30, cy: yOf(i), r: 11, fill: c, stroke: '#0b0e22', 'stroke-width': 3, class: 'node' });
        node.addEventListener('pointerdown', (e) => {
          if (connected.has(i)) return;
          e.preventDefault();
          const line = el('line', { x1: 30, y1: yOf(i), x2: 30, y2: yOf(i), stroke: c, 'stroke-width': 10, 'stroke-linecap': 'round' }, false);
          drag = { i, line };
          svg.setPointerCapture(e.pointerId);
        });
      });
      svg.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const p = toSvg(e);
        drag.line.setAttribute('x2', p.x); drag.line.setAttribute('y2', p.y);
      });
      svg.addEventListener('pointerup', (e) => {
        if (!drag) return;
        const p = toSvg(e), target = rightPos[drag.i];
        const nearAny = Object.values(rightPos).some((rp) => Math.hypot(p.x - rp.x, p.y - rp.y) < 22);
        if (Math.hypot(p.x - target.x, p.y - target.y) < 22) {
          drag.line.setAttribute('x2', target.x); drag.line.setAttribute('y2', target.y);
          connected.set(drag.i, drag.line); beep(880, 0.08);
          if (connected.size === n) setTimeout(done, 250);
        } else {
          drag.line.remove();
          if (nearAny && D.wireStrict) {
            buzz();
            connected.forEach((l) => l.remove()); connected.clear();
            svg.classList.add('bad'); setTimeout(() => svg.classList.remove('bad'), 300);
          }
        }
        drag = null;
      });
    },

    calibrate(body, done) {
      const N = D.calRounds;
      body.innerHTML = `
        <p class="hint">Hit <b>LOCK</b> when the needle is in the green zone, ${N} times.${D.calStrict ? ' A miss costs you a level!' : ''}</p>
        <div class="rounds">${'<i></i>'.repeat(N)}</div>
        <div class="gauge"><div class="zone"></div><div class="needle"></div></div>
        <button class="big">LOCK 💗</button>`;
      const gauge = body.querySelector('.gauge'), zone = body.querySelector('.zone'), needle = body.querySelector('.needle');
      const dots = body.querySelectorAll('.rounds i');
      let round = 0, pos = 0, dir = 1, z0 = 0, raf = 0, prev = performance.now(), locked = false, t = 0;
      const width = () => Math.max(0.06, D.calW0 - round * D.calShrink);
      const setZone = () => {
        const w = width();
        z0 = 0.05 + Math.random() * (0.9 - w);
        zone.style.left = (z0 * 100) + '%'; zone.style.width = (w * 100) + '%';
      };
      setZone();
      const tick = (now) => {
        const dt = Math.min(0.05, (now - prev) / 1000); prev = now; t += dt;
        if (!locked) {
          let sp = D.calSpeed + round * D.calUp;
          if (D.calWobble) sp *= 1 + 0.6 * Math.sin(t * 2.7) * Math.sin(t * 1.3);
          pos += dir * Math.max(0.15, sp) * dt;
          if (pos > 1) { pos = 1; dir = -1; } if (pos < 0) { pos = 0; dir = 1; }
          needle.style.left = (pos * 100) + '%';
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      body.querySelector('button').addEventListener('click', () => {
        if (locked) return;
        locked = true;
        const ok = pos >= z0 && pos <= z0 + width();
        gauge.classList.add(ok ? 'good' : 'bad');
        ok ? beep(880, 0.12) : buzz();
        setTimeout(() => {
          gauge.classList.remove('good', 'bad');
          if (ok) { round++; if (round === N) { dots[N - 1].classList.add('on'); return done(); } }
          else if (D.calStrict && round > 0) round--;
          dots.forEach((d, i) => d.classList.toggle('on', i < round));
          setZone();
          locked = false;
        }, 450);
      });
      return () => cancelAnimationFrame(raf);
    },

    download(body, done) {
      const files = ['first_texts.txt', 'voice_notes.zip', 'selfies_2023/', 'inside_jokes.db', 'cute_photos.jpg', 'love_letters.pdf'];
      body.innerHTML = `
        <p class="hint">The signal keeps drifting. Keep your receiver <b>inside the band</b>: data only flows while you're locked on.${D.dlDecay ? ' Lose it and the download slips back!' : ''}</p>
        <div class="signal"><div class="sig-band"></div><div class="sig-recv"></div></div>
        <input type="range" class="tuner" min="0" max="1000" value="500" aria-label="Receiver">
        <div class="dl-box">Searching for signal…</div>
        <div class="dl-bar"><div></div></div>`;
      const band = body.querySelector('.sig-band'), recv = body.querySelector('.sig-recv');
      const tuner = body.querySelector('.tuner'), box = body.querySelector('.dl-box'), bar = body.querySelector('.dl-bar div');
      const ph = [Math.random() * 6, Math.random() * 6, Math.random() * 6];
      let raf = 0, prev = performance.now(), t = 0, prog = 0;
      band.style.width = (D.dlTol * 200) + '%';
      const tick = (now) => {
        const dt = Math.min(0.05, (now - prev) / 1000); prev = now; t += dt;
        const s = D.dlDrift;
        const target = 0.5 + 0.25 * Math.sin(t * 0.9 * s + ph[0]) + 0.13 * Math.sin(t * 2.1 * s + ph[1]) + 0.07 * Math.sin(t * 3.7 * s + ph[2]);
        const r = tuner.value / 1000;
        band.style.left = ((target - D.dlTol) * 100) + '%';
        recv.style.left = (r * 100) + '%';
        const on = Math.abs(r - target) < D.dlTol;
        band.classList.toggle('on', on);
        prog = Math.max(0, Math.min(1, prog + (on ? dt / D.dlTime : -dt * D.dlDecay)));
        bar.style.width = (prog * 100) + '%';
        box.textContent = (on ? '📶 Receiving ' : '⚠ Signal lost… ') + files[Math.min(files.length - 1, (prog * files.length) | 0)] + ` ${Math.round(prog * 100)}%`;
        if (prog >= 1) { box.textContent = 'All messages recovered ♥'; return done(); }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    },

    keypad(body, done) {
      const code = String(CFG.keypadCode || '1234');
      body.innerHTML = `
        <p class="hint">${escapeHtml(CFG.keypadHint || 'Enter the secret code.')}</p>
        <div class="keypad-screen"></div>
        <p class="status tries"></p>
        <div class="keypad"></div>`;
      const screen = body.querySelector('.keypad-screen'), pad = body.querySelector('.keypad'), tries = body.querySelector('.tries');
      let entry = '', wrong = 0, lockedUntil = 0, lockTimer = 0;
      const layout = () => {
        const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
        if (D.keyShuffle) shuffle(digits);
        pad.innerHTML = digits.slice(0, 9).map((n) => `<button>${n}</button>`).join('') +
          `<button data-k="clear">⌫</button><button>${digits[9]}</button><button data-k="ok">✓</button>`;
      };
      const showTries = () => { tries.textContent = D.keyTries < 99 ? `Attempts left: ${D.keyTries - wrong}` : ''; };
      const show = () => { screen.textContent = entry.padEnd(code.length, '•'); };
      layout(); show(); showTries();
      const press = (k) => {
        if (performance.now() < lockedUntil) return;
        if (k === 'clear') entry = entry.slice(0, -1);
        else if (k === 'ok') {
          if (entry === code) { screen.textContent = 'OK ♥'; return done(); }
          buzz(); screen.classList.add('bad'); setTimeout(() => screen.classList.remove('bad'), 300);
          entry = ''; wrong++;
          if (wrong >= D.keyTries) {
            wrong = 0; lockedUntil = performance.now() + 8000;
            const upd = () => {
              const s = Math.ceil((lockedUntil - performance.now()) / 1000);
              if (s > 0) { screen.textContent = `LOCKED ${s}s`; lockTimer = setTimeout(upd, 250); }
              else { show(); showTries(); }
            };
            upd(); layout();
            return;
          }
          showTries(); layout();
        } else if (entry.length < code.length) { entry += k; beep(500 + +k * 40, 0.06); }
        show();
      };
      pad.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) press(b.dataset.k || b.textContent); });
      const onKey = (e) => {
        if (/^[0-9]$/.test(e.key)) press(e.key);
        else if (e.key === 'Backspace') press('clear');
        else if (e.key === 'Enter') press('ok');
      };
      window.addEventListener('keydown', onKey);
      return () => { window.removeEventListener('keydown', onKey); clearTimeout(lockTimer); };
    },

    hearts(body, done) {
      const N = D.hearts;
      body.innerHTML = `<p class="status">Tap the hearts! ${D.decoys ? 'Avoid 💔 and 🖤: they cost you a heart. ' : ''}<b class="cnt">0</b>/${N}</p><div class="heart-field"></div>`;
      const field = body.querySelector('.heart-field'), cnt = body.querySelector('.cnt');
      const goodE = ['💖', '💗', '💕', '💘', '💝', '❤️', '💓', '💞'];
      const badE = ['💔', '🖤'];
      const fw = field.clientWidth || 320, fh = field.clientHeight || 280;
      let got = 0, raf = 0, prev = performance.now();
      const hs = [];
      const make = (em, good) => {
        const b = document.createElement('button');
        b.textContent = em;
        field.appendChild(b);
        const a = Math.random() * TAU, sp = D.heartSpeed * (0.7 + Math.random() * 0.6);
        const h = { b, good, x: Math.random() * (fw - 50), y: Math.random() * (fh - 50), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, alive: true };
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          if (!h.alive) return;
          if (!h.good) {
            buzz();
            field.classList.add('bad'); setTimeout(() => field.classList.remove('bad'), 250);
            const dead = hs.filter((x) => x.good && !x.alive);
            if (dead.length) {
              const r = dead[(Math.random() * dead.length) | 0];
              r.alive = true; r.b.classList.remove('pop');
              r.x = Math.random() * (fw - 50); r.y = Math.random() * (fh - 50);
              got--; cnt.textContent = got;
            }
            return;
          }
          h.alive = false; b.classList.add('pop'); beep(700 + got * 60, 0.1, 'triangle');
          got++; cnt.textContent = got;
          if (got === N) setTimeout(done, 300);
        });
        return h;
      };
      for (let i = 0; i < N; i++) hs.push(make(goodE[i % goodE.length], true));
      for (let i = 0; i < D.decoys; i++) hs.push(make(badE[i % badE.length], false));
      const tick = (now) => {
        const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
        for (const h of hs) {
          if (!h.alive) continue;
          h.x += h.vx * dt; h.y += h.vy * dt;
          if (h.x < 0 || h.x > fw - 46) { h.vx *= -1; h.x = Math.max(0, Math.min(fw - 46, h.x)); }
          if (h.y < 0 || h.y > fh - 46) { h.vy *= -1; h.y = Math.max(0, Math.min(fh - 46, h.y)); }
          h.b.style.transform = `translate(${h.x}px, ${h.y}px)`;
        }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    },

    simon(body, done) {
      const pads = [['#ff4d6d', 330], ['#4dabf7', 440], ['#4be08a', 554], ['#ffd93d', 659]];
      const LEN = D.simonLen, GAP = D.simonGap;
      const newSeq = () => Array.from({ length: LEN }, () => (Math.random() * 4) | 0);
      let seq = newSeq();
      body.innerHTML = `<p class="status">Watch the pattern…</p><div class="simon">${pads.map(([c], i) => `<button data-i="${i}" style="background:${c};color:${c}"></button>`).join('')}</div>`;
      const status = body.querySelector('.status'), btns = body.querySelectorAll('.simon button');
      let step = 1, input = [], showing = true;
      const timers = [];
      const later = (fn, ms) => timers.push(setTimeout(fn, ms));
      const flash = (i) => { btns[i].classList.add('lit'); beep(pads[i][1], 0.25, 'triangle'); later(() => btns[i].classList.remove('lit'), GAP * 0.6); };
      const play = () => {
        showing = true; input = [];
        status.textContent = `Scan ${step}/${LEN}: watch…`;
        for (let k = 0; k < step; k++) later(() => flash(seq[k]), 600 + k * GAP);
        later(() => { showing = false; status.textContent = `Your turn (${step} lights)`; }, 600 + step * GAP);
      };
      btns.forEach((b) => b.addEventListener('click', () => {
        if (showing) return;
        const i = +b.dataset.i;
        flash(i);
        input.push(i);
        if (seq[input.length - 1] !== i) {
          buzz(); showing = true;
          if (D.simonStrict) { step = 1; seq = newSeq(); status.textContent = 'Wrong! Restarting with a new pattern 💫'; }
          else status.textContent = 'Oops! Watch again 💫';
          later(play, 1100); return;
        }
        if (input.length === step) {
          if (step === LEN) { status.textContent = 'Scan complete: all systems cute ♥'; showing = true; later(done, 500); return; }
          step++; showing = true; later(play, 700);
        }
      }));
      play();
      return () => timers.forEach(clearTimeout);
    },
  };

  // ================================================================
  //  Intro portrait + boot
  // ================================================================
  function drawPortrait() {
    const c = $('#intro-art'); if (!c) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = 260 * dpr; c.height = 130 * dpr;
    const g = c.getContext('2d');
    let t0 = performance.now();
    (function loop(now) {
      if ($('#intro').classList.contains('hidden')) return;
      const t = (now - t0) / 1000;
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, 260, 130);
      g.save(); g.scale(1.6, 1.6);
      drawLuna(g, 50, 55, 1, t, Math.sin(t) > 0.3 ? 'love' : null);
      drawBolt(g, 112, 52, t, Math.sin(t) > 0.3 ? 'love' : null);
      g.restore();
      heart(g, 130, 34 + Math.sin(t * 3) * 4, 2.2, '#ff5fa2');
      requestAnimationFrame(loop);
    })(t0);
  }

  $('#intro-name').textContent = CFG.herName || 'Captain';
  document.querySelectorAll('.her-robot').forEach((e) => { e.textContent = HER; });
  document.querySelectorAll('.his-robot').forEach((e) => { e.textContent = HIM; });
  loadLevel(state.level);
  drawPortrait();
  requestAnimationFrame(frame);
  $('#btn-start').addEventListener('click', () => {
    $('#intro').classList.add('hidden');
    $('#hud').classList.remove('hidden');
    state.paused = false;
    state.grace = clock + 3;
    showBanner();
    if (CFG.music) {
      try { const a = new Audio(CFG.music); a.loop = true; a.volume = 0.35; a.play().catch(() => {}); } catch (e) {}
    }
    if (state.done.length) toast(`Welcome back! ${state.done.length}/${ALL_TASKS.length} chips restored`);
  });
})();
