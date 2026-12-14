// LEVEL 5 — Signal Lost (Communications Room).
// Rebuild a transmission by tuning frequency / phase (/ amplitude on Insane) bands
// until your wave overlays the target. Maths lives in ./signal.logic.js.
import './signal.css';
import * as L from './signal.logic.js';

export const id = 'signal';
export const PARAMS = L.PARAMS;

const COLORS = ['#ff6fb5', '#ff9a2e', '#ffd24a', '#46f0a0', '#b28cff'];

export function mount(root, ctx) {
  const P = L.getParams(ctx.difficulty, ctx.variant);
  const rng = ctx.rng.fork(5);
  const noiseRng = ctx.rng.fork(6);
  const noiseFn = () => noiseRng.next();
  ctx.setSize('wide');

  root.innerHTML = `
  <div class="pz-signal">
    <div class="sg-top">
      <div class="sg-scope-wrap">
        <div class="sg-tag"><span>OSCILLOSCOPE</span><span class="sg-legend"><i class="lt"></i>TRANSMISSION <i class="lp"></i>YOUR SIGNAL</span></div>
        <canvas class="sg-scope" aria-label="Oscilloscope: target transmission and your reconstruction"></canvas>
        <div class="sg-flash" aria-live="polite"></div>
      </div>
      <div class="sg-side">
        <div class="sg-readout">
          <span class="sg-k">SIGNAL MATCH</span>
          <b class="sg-match">0%</b>
          <div class="sg-hold" aria-hidden="true"><i></i></div>
          <span class="sg-thr">LOCK ≥ ${Math.round(P.threshold * 100)}% · HOLD ${P.hold}s</span>
        </div>
        <div class="sg-round"></div>
        <div class="sg-spec-wrap">
          <span class="sg-k">SPECTRUM ANALYZER${P.spectrum === 'noisy' ? ' · INTERFERENCE' : ''}</span>
          <canvas class="sg-spec" aria-label="Spectrum analyzer"></canvas>
        </div>
      </div>
    </div>
    <div class="sg-bands"></div>
  </div>`;
  const $ = (s) => root.querySelector(s);
  const scope = $('.sg-scope'), spec = $('.sg-spec');
  const sc = scope.getContext('2d'), pc = spec.getContext('2d');
  const bandsEl = $('.sg-bands');
  const matchEl = $('.sg-match'), holdEl = $('.sg-hold i'), flashEl = $('.sg-flash');

  // ---------- state ----------
  let round = 0, target = [], bands = [], ghosts = [];
  let clean = new Float32Array(L.N), mine = new Float32Array(L.N), shown = new Float32Array(L.N);
  let m = 0, hold = 0, solo = -1, time = 0, driftT = 0, glitch = null, noiseT = 0;
  let state = 'play', transitionT = 0, quick = true, lastTick = 0;
  let paused = false, raf = 0, last = performance.now();
  let lastMatchText = '';

  // ---------- canvas sizing ----------
  const dims = { s: [0, 0], p: [0, 0] };
  let dpr = 1;
  function fit() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    for (const [cv, key] of [[scope, 's'], [spec, 'p']]) {
      const r = cv.getBoundingClientRect();
      dims[key] = [r.width, r.height];
      cv.width = Math.max(1, Math.round(r.width * dpr)); cv.height = Math.max(1, Math.round(r.height * dpr));
    }
  }
  const ro = new ResizeObserver(fit);
  ro.observe(scope); ro.observe(spec);

  // ---------- rounds ----------
  function startRound(i) {
    round = i;
    const K = P.rounds[i];
    target = L.generateTarget(K, P, rng);
    bands = L.initialBands(target, P, rng);
    ghosts = L.makeGhosts(target, P, rng);
    clean = L.sample(target);
    solo = -1; hold = 0; driftT = 0; glitch = null;
    state = 'play';
    buildBands();
    recompute();
    $('.sg-round').innerHTML = `ROUND <b>${i + 1}</b>/${P.rounds.length} · <span>${K} BANDS</span>${P.driftEvery ? ' · <em>PHASE DRIFT</em>' : ''}`;
    ctx.setStatus(`Round ${i + 1}/${P.rounds.length}: tune ${K} bands until your signal overlays the transmission.`);
    ctx.timer.start(P.roundTime[i], () => ctx.fail('Transmission window closed — signal lost'));
    ctx.sfx('scan');
  }

  function buildBands() {
    bandsEl.innerHTML = bands.map((b, i) => `
      <div class="sg-band" data-i="${i}" style="--bc:${COLORS[i]}">
        <div class="sg-bh">
          <span class="sg-bn">BAND ${i + 1}</span>
          ${P.ampControl ? '' : `<span class="sg-amp-ro">STRENGTH ${b.a.toFixed(2)}</span>`}
          <button class="sg-solo" data-act="solo" aria-pressed="false" title="Inspect this band alone">SOLO</button>
        </div>
        ${row(i, 'f', 'FREQ', 1, P.fMax)}
        ${row(i, 'p', 'PHASE', 0, L.PHASE_STEPS - 1)}
        ${P.ampControl ? row(i, 'a', 'AMP', 0, L.AMP_STEPS.length - 1) : ''}
      </div>`).join('');
    bands.forEach((_, i) => syncBand(i));
  }
  function row(i, k, label, min, max) {
    return `<div class="sg-row" data-k="${k}">
      <label for="sg-${k}-${i}">${label}</label>
      <button class="sg-step" data-act="step" data-d="-1" aria-label="${label} down">−</button>
      <input id="sg-${k}-${i}" type="range" min="${min}" max="${max}" step="1">
      <button class="sg-step" data-act="step" data-d="1" aria-label="${label} up">+</button>
      <output></output>
    </div>`;
  }
  const ctrlVal = (b, k) => (k === 'a' ? L.AMP_STEPS.indexOf(b.a) : b[k]);
  const fmtVal = (b, k) => (k === 'f' ? `${b.f} Hz` : k === 'p' ? `${b.p * L.PHASE_DEG}°` : b.a.toFixed(2));
  function syncBand(i) {
    const card = bandsEl.querySelector(`.sg-band[data-i="${i}"]`);
    if (!card) return;
    for (const r of card.querySelectorAll('.sg-row')) {
      const k = r.dataset.k;
      r.querySelector('input').value = ctrlVal(bands[i], k);
      r.querySelector('output').textContent = fmtVal(bands[i], k);
    }
    card.classList.toggle('solo', solo === i);
    card.querySelector('.sg-solo').setAttribute('aria-pressed', String(solo === i));
  }
  function setCtrl(i, k, v) {
    const b = bands[i];
    if (k === 'f') b.f = Math.max(1, Math.min(P.fMax, v));
    else if (k === 'p') b.p = ((v % L.PHASE_STEPS) + L.PHASE_STEPS) % L.PHASE_STEPS;
    else b.a = L.AMP_STEPS[Math.max(0, Math.min(L.AMP_STEPS.length - 1, v))];
    syncBand(i);
    recompute();
    const now = performance.now();
    if (now - lastTick > 55) { lastTick = now; ctx.sfx('tick', { volume: 0.4 }); }
  }
  function recompute() { mine = L.sample(bands, mine); m = L.matchSamples(mine, clean); }

  function onInput(e) {
    if (state !== 'play') return;
    const inp = e.target.closest('input[type=range]');
    if (!inp) return;
    const i = +inp.closest('.sg-band').dataset.i, k = inp.closest('.sg-row').dataset.k;
    setCtrl(i, k, +inp.value);
  }
  function onClick(e) {
    const btn = e.target.closest('button[data-act]');
    if (!btn || state !== 'play') return;
    const card = btn.closest('.sg-band'); const i = +card.dataset.i;
    if (btn.dataset.act === 'solo') {
      solo = solo === i ? -1 : i;
      bands.forEach((_, j) => syncBand(j));
      bandsEl.classList.toggle('soloing', solo >= 0);
      ctx.sfx('click');
    } else {
      const k = btn.closest('.sg-row').dataset.k;
      setCtrl(i, k, ctrlVal(bands[i], k) + +btn.dataset.d);
    }
  }
  bandsEl.addEventListener('input', onInput);
  bandsEl.addEventListener('click', onClick);

  function passRound() {
    const rem = ctx.timer.remaining();
    if (rem !== null && rem < P.roundTime[round] * 0.35) quick = false;
    ctx.timer.stop();
    ctx.sfx('unlock');
    state = 'locked'; transitionT = 1.4;
    say(round + 1 < P.rounds.length ? 'CARRIER LOCKED' : 'TRANSMISSION DECODED', 'ok');
  }
  function advance() {
    if (round + 1 < P.rounds.length) startRound(round + 1);
    else {
      state = 'done';
      ctx.complete({
        bonus: { quick: { label: 'Every round locked with 35% of its time left', achieved: quick } },
        message: 'Transmission reconstructed — the signal is clear',
      });
    }
  }
  function say(text, kind = '') {
    flashEl.textContent = text;
    flashEl.className = 'sg-flash show ' + kind;
    void flashEl.offsetWidth;
  }

  // ---------- drawing ----------
  function drawScope() {
    const [W, H] = dims.s; if (!W) return;
    sc.setTransform(dpr, 0, 0, dpr, 0, 0);
    sc.clearRect(0, 0, W, H);
    sc.fillStyle = '#03080f'; sc.fillRect(0, 0, W, H);
    // grid
    sc.strokeStyle = 'rgba(54,226,255,0.08)'; sc.lineWidth = 1;
    sc.beginPath();
    for (let i = 1; i < 10; i++) { const x = Math.round((W * i) / 10) + 0.5; sc.moveTo(x, 0); sc.lineTo(x, H); }
    for (let i = 1; i < 6; i++) { const y = Math.round((H * i) / 6) + 0.5; sc.moveTo(0, y); sc.lineTo(W, y); }
    sc.stroke();
    sc.strokeStyle = 'rgba(54,226,255,0.22)'; sc.beginPath(); sc.moveTo(0, H / 2 + 0.5); sc.lineTo(W, H / 2 + 0.5); sc.stroke();
    let amax = 0.4; for (const b of target) amax += b.a;
    const ys = (H / 2 - 12) / Math.max(1.2, amax * 0.8);
    const line = (arr, col, w, alpha = 1, dash = null) => {
      sc.globalAlpha = alpha; sc.strokeStyle = col; sc.lineWidth = w; sc.setLineDash(dash || []);
      sc.beginPath();
      for (let i = 0; i <= L.N; i++) { const x = (i / L.N) * W, y = H / 2 - arr[i % L.N] * ys; if (i) sc.lineTo(x, y); else sc.moveTo(x, y); }
      sc.stroke(); sc.globalAlpha = 1; sc.setLineDash([]);
    };
    if (solo >= 0) {
      const b = bands[solo];
      line(shown, '#36e2ff', 1.5, 0.22);
      const pr = L.project(shown, b.f);
      const ghost = L.sample([{ f: b.f, p: (pr.phaseDeg / L.PHASE_DEG), a: pr.amp }]);
      line(ghost, '#36e2ff', 2, 0.95, [6, 5]);
      line(L.sample([b]), COLORS[solo], 2.5);
      sc.font = '12px "Share Tech Mono", monospace'; sc.fillStyle = '#8fb0c8'; sc.textAlign = 'left'; sc.textBaseline = 'top';
      sc.fillText(W < 520 ? `SOLO B${solo + 1} · ${b.f} Hz · dashed = carrier${pr.amp < 0.08 ? ' (NONE)' : ''}` : `SOLO BAND ${solo + 1} · ${b.f} Hz — dashed = transmission content at ${b.f} Hz${pr.amp < 0.08 ? ' (NONE)' : ''}`, 10, 8);
    } else {
      line(shown, '#36e2ff', 6, 0.12);
      line(shown, '#36e2ff', 1.8, 0.9);
      line(mine, '#ff6fb5', 5, 0.14);
      line(mine, '#ff6fb5', 2, 1);
    }
    // vignette sweep
    const sx = ((time * 0.35) % 1) * W;
    const g = sc.createLinearGradient(sx - 60, 0, sx, 0);
    g.addColorStop(0, 'rgba(54,226,255,0)'); g.addColorStop(1, 'rgba(54,226,255,0.06)');
    sc.fillStyle = g; sc.fillRect(sx - 60, 0, 60, H);
  }

  function drawSpectrum() {
    const [W, H] = dims.p; if (!W) return;
    pc.setTransform(dpr, 0, 0, dpr, 0, 0);
    pc.fillStyle = '#03080f'; pc.fillRect(0, 0, W, H);
    const n = P.fMax, bw = W / n, base = H - 16;
    if (P.spectrum === 'none') {
      for (let i = 0; i < 140; i++) { pc.fillStyle = `rgba(143,176,200,${noiseRng.next() * 0.25})`; pc.fillRect(noiseRng.next() * W, noiseRng.next() * H, 2, 2); }
      pc.fillStyle = '#ff4d6a'; pc.font = '12px "Share Tech Mono", monospace'; pc.textAlign = 'center'; pc.textBaseline = 'middle';
      pc.fillText(W < 220 ? 'OFFLINE · USE SOLO' : 'ANALYZER OFFLINE · USE SOLO', W / 2, H / 2);
    } else {
      const mags = L.spectrum(P.spectrum === 'clean' ? clean : shown, n);
      for (let f = 1; f <= n; f++) {
        const h = Math.min(1, mags[f] / 1.1) * (base - 6);
        const x = (f - 1) * bw + 3;
        const grd = pc.createLinearGradient(0, base - h, 0, base);
        grd.addColorStop(0, '#36e2ff'); grd.addColorStop(1, 'rgba(54,226,255,0.25)');
        pc.fillStyle = grd; pc.fillRect(x, base - h, bw - 6, h);
      }
    }
    pc.font = '10px "Share Tech Mono", monospace'; pc.textAlign = 'center'; pc.textBaseline = 'alphabetic';
    for (let f = 1; f <= n; f++) {
      const cx = (f - 1) * bw + bw / 2;
      const owners = bands.map((b, i) => (b.f === f ? i : -1)).filter((i) => i >= 0);
      owners.forEach((i, k) => { pc.fillStyle = COLORS[i]; pc.fillRect(cx - 6 + k * 4, base + 2, 4, 4); });
      pc.fillStyle = '#5d7d96'; pc.fillText(String(f), cx, H - 2);
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (paused || ctx.isPaused()) return;
    time += dt;
    if (state === 'play') {
      if (P.driftEvery) {
        driftT += dt;
        if (driftT >= P.driftEvery) {
          driftT = 0;
          const d = L.drift(target, rng);
          target = d.target; clean = L.sample(target); recompute();
          say(`PHASE DRIFT · CARRIER ${d.dir > 0 ? '+' : '−'}${L.PHASE_DEG}°`, 'warn');
          ctx.sfx('zap', { volume: 0.5 });
        }
      }
      if (glitch) { glitch.life -= dt; if (glitch.life <= 0) glitch = null; }
      else if (P.glitch && noiseRng.next() < P.glitch * dt) {
        glitch = { at: noiseRng.next() * 0.8, len: noiseRng.range(0.06, 0.2), kind: noiseRng.chance(0.5) ? 'drop' : 'spike', amp: noiseRng.range(0.6, 1.4), life: noiseRng.range(0.12, 0.3) };
      }
      if (m >= P.threshold) {
        hold += dt;
        if (hold >= P.hold) passRound();
      } else hold = Math.max(0, hold - dt * 2);
    } else if (state === 'locked') {
      transitionT -= dt;
      if (transitionT <= 0) advance();
    }
    noiseT -= dt;
    if (noiseT <= 0 || P.noise === 0) {
      noiseT = 1 / 30;
      if (P.noise || P.ghosts || glitch) L.displayed(clean, ghosts, P, time, noiseFn, glitch, shown);
      else shown.set(clean);
    }
    // readout
    const pct = Math.floor(m * 100);
    const txt = `${pct}%`;
    if (txt !== lastMatchText) {
      lastMatchText = txt; matchEl.textContent = txt;
      matchEl.className = 'sg-match ' + (m >= P.threshold ? 'ok' : m >= 0.7 ? 'mid' : 'low');
    }
    holdEl.style.transform = `scaleX(${state === 'play' ? Math.min(1, hold / P.hold) : 1})`;
    drawScope();
    drawSpectrum();
  }

  fit();
  startRound(0);
  raf = requestAnimationFrame(frame);

  return {
    destroy() {
      cancelAnimationFrame(raf); raf = 0;
      ro.disconnect();
      bandsEl.removeEventListener('input', onInput);
      bandsEl.removeEventListener('click', onClick);
    },
    pause() { paused = true; cancelAnimationFrame(raf); raf = 0; },
    resume() { if (!paused) return; paused = false; last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); },
    hint() { return state === 'play' ? L.hintText(bands, target, P) : null; },
    onKey(e) {
      // 1-5 focus a band's frequency slider; S toggles solo on the focused band
      if (/^[1-5]$/.test(e.key) && !(e.target instanceof HTMLInputElement && e.target.type === 'text')) {
        const el = bandsEl.querySelector(`.sg-band[data-i="${+e.key - 1}"] input`);
        if (el) { el.focus(); e.preventDefault(); }
      }
    },
    debugSolve() {
      while (state !== 'done') {
        bands = L.solution(target).map((b) => ({ ...b }));
        recompute();
        state = 'locked';
        ctx.timer.stop();
        advance();
      }
    },
    _state: () => ({ round, match: m, hold, bands: bands.map((b) => ({ ...b })), target: target.map((b) => ({ ...b })), state }),
  };
}
