// LEVEL 2 · Memory Recovery (Memory Archive) — watch corrupted glyph sequences and rebuild them.
import './memorySequence.css';
import { PARAMS as P, generateRound, checkInput, glyphPitch, columnsFor } from './memorySequence.logic.js';

export const id = 'memorySequence';
export const PARAMS = P;

// 16 original geometric glyphs (viewBox 0 0 40 40, stroked)
const GLYPHS = [
  '<path d="M20 6L34 32H6Z"/><path d="M20 18V26"/>',
  '<path d="M20 5L35 20L20 35L5 20Z"/><circle cx="20" cy="20" r="3.5"/>',
  '<path d="M20 5L33 12.5V27.5L20 35L7 27.5V12.5Z"/><path d="M7 12.5L20 20L33 12.5M20 20V35"/>',
  '<rect x="6" y="6" width="28" height="28"/><rect x="14" y="14" width="12" height="12"/>',
  '<circle cx="20" cy="20" r="13"/><path d="M20 3V13M20 27V37M3 20H13M27 20H37"/>',
  '<path d="M7 8L17 20L7 32M19 8L29 20L19 32"/>',
  '<path d="M8 6H32L8 34H32Z"/>',
  '<path d="M6 32H14V22H22V12H30V6"/><path d="M6 32H34"/>',
  '<path d="M27 7A14 14 0 1 0 27 33A11 11 0 1 1 27 7Z"/>',
  '<path d="M20 4L24 16L36 20L24 24L20 36L16 24L4 20L16 16Z"/>',
  '<circle cx="20" cy="20" r="14"/><circle cx="20" cy="11" r="2.5"/><circle cx="12" cy="25" r="2.5"/><circle cx="28" cy="25" r="2.5"/>',
  '<path d="M20 35V14M9 5V14H31V5M15 26H25"/>',
  '<path d="M7 33H14V25A6 6 0 0 1 14 15A9 9 0 0 1 26 15A6 6 0 0 1 26 25V33H33"/>',
  '<rect x="6" y="6" width="11" height="11"/><rect x="23" y="23" width="11" height="11"/><path d="M23 6H34V17M6 23V34H17"/>',
  '<path d="M4 27L12 13L20 27L28 13L36 27"/><path d="M4 33H36"/>',
  '<path d="M20 20H26V26H13V13H32V32H7V7H34"/>',
];
const glyphSvg = (g) => `<svg viewBox="0 0 40 40" aria-hidden="true">${GLYPHS[g]}</svg>`;
const GLYPH_NAMES = ['Delta', 'Prism', 'Cube', 'Vault', 'Sight', 'Surge', 'Hourglass', 'Stair', 'Crescent', 'Nova', 'Orbit', 'Fork', 'Arch', 'Lattice', 'Wave', 'Spiral'];

export function mount(root, ctx) {
  const p = ctx.variant === 'final' ? P.final[ctx.difficulty] || P.final.hard : P[ctx.difficulty] || P.hard;
  const R = p.lengths.length;
  const rng = ctx.rng;
  const hasDecoys = p.distractors.some((d) => d > 0);

  root.innerHTML = `
    <div class="pz-memorySequence">
      <div class="ms-hud">
        <div class="ms-read"><span>ROUND</span><b data-r="round">1/${R}</b></div>
        <div class="ms-read"><span>SEQUENCE</span><b data-r="len">--</b></div>
        <div class="ms-read"><span>MODE</span><b data-r="mode">FORWARD</b></div>
        <div class="ms-read"><span>INTEGRITY</span><b class="ms-pips" data-r="lives"></b></div>
      </div>
      <div class="ms-screen">
        <div class="ms-phase" data-r="phase">STANDBY</div>
        <div class="ms-track" data-r="track"></div>
      </div>
      <div class="ms-gridwrap"><div class="ms-grid" role="group" aria-label="Memory glyphs"></div><div class="ms-banner hidden"></div></div>
      <div class="ms-legend">
        <span class="ms-key ms-key-c"><i></i>CYAN FLASH = memory fragment</span>
        ${hasDecoys ? '<span class="ms-key ms-key-o"><i></i>ORANGE GLITCH = corruption &middot; ignore it</span>' : ''}
        ${p.shuffle ? '<span class="ms-key ms-key-s"><i></i>Glyphs relocate after playback &middot; remember shapes</span>' : ''}
      </div>
    </div>`;
  const el = root.querySelector('.pz-memorySequence');
  const grid = el.querySelector('.ms-grid');
  const banner = el.querySelector('.ms-banner');
  const read = (k) => el.querySelector(`[data-r="${k}"]`);

  // ---- pausable clock (all timing runs through this so pause freezes playback)
  let clock = 0, last = performance.now(), raf = 0, destroyed = false, finished = false, autoSolve = false;
  let tasks = [];
  const after = (ms, fn) => { const t = { at: clock + (autoSolve ? ms * 0.04 : ms), fn }; tasks.push(t); return t; };
  const cancelAll = () => { tasks = []; };
  function frame(now) {
    const dt = now - last; last = now;
    if (!ctx.isPaused()) {
      clock += Math.min(dt, 100);
      const due = tasks.filter((t) => t.at <= clock);
      if (due.length) { tasks = tasks.filter((t) => t.at > clock); due.sort((a, b) => a.at - b.at).forEach((t) => !destroyed && t.fn()); }
    }
    if (!destroyed) raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  let round = 0, data = null, layout = [], entered = [], phase = 'standby', mistakes = 0, cursor = 0;
  let fastRecall = true;
  let tiles = new Map(); // glyph -> button

  function showBanner(text, kind) {
    banner.className = 'ms-banner ' + kind;
    banner.textContent = text;
    void banner.offsetWidth; banner.classList.add('show');
  }
  const hideBanner = () => { banner.className = 'ms-banner hidden'; };

  function renderLives() {
    const max = p.maxMistakes + 1, left = max - mistakes;
    read('lives').innerHTML = Array.from({ length: max }, (_, i) => `<i class="${i < left ? 'on' : ''}"></i>`).join('');
  }
  function renderTrack() {
    const L = data.expected.length;
    read('track').innerHTML = Array.from({ length: L }, (_, i) => {
      const g = entered[i];
      return `<span class="${g !== undefined ? 'done' : i === entered.length && phase === 'recall' ? 'next' : ''}">${g !== undefined ? glyphSvg(g) : `<em>${String(i + 1).padStart(2, '0')}</em>`}</span>`;
    }).join('');
  }
  function setPhase(ph, label) {
    phase = ph;
    el.dataset.phase = ph;
    read('phase').textContent = label;
    grid.setAttribute('aria-disabled', String(ph !== 'recall'));
  }

  function buildGrid(order) {
    grid.style.setProperty('--cols', columnsFor(order.length));
    grid.innerHTML = '';
    tiles = new Map();
    order.forEach((g, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ms-tile';
      b.dataset.g = g;
      b.tabIndex = i === cursor ? 0 : -1;
      b.setAttribute('aria-label', `Glyph ${GLYPH_NAMES[g]}`);
      b.innerHTML = `${glyphSvg(g)}<u></u>`;
      b.addEventListener('click', (e) => { if (e.detail === 0) return; cursor = layout.indexOf(g); press(g); });
      grid.appendChild(b);
      tiles.set(g, b);
    });
  }

  /** move existing tiles into a new order with a FLIP animation */
  function relocate(order) {
    const first = new Map([...tiles].map(([g, b]) => [g, b.getBoundingClientRect()]));
    order.forEach((g) => grid.appendChild(tiles.get(g)));
    layout = order;
    tiles.forEach((b, g) => {
      const a = first.get(g), z = b.getBoundingClientRect();
      b.animate?.([{ transform: `translate(${a.left - z.left}px, ${a.top - z.top}px)` }, { transform: 'none' }],
        { duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 520, easing: 'cubic-bezier(.5,0,.2,1)' });
    });
    tiles.forEach((b) => { b.tabIndex = -1; });
    layoutFocus();
  }
  function layoutFocus() { const b = tiles.get(layout[cursor]); if (b) b.tabIndex = 0; }

  function flash(g, kind, dur) {
    const b = tiles.get(g);
    if (!b) return;
    const cls = kind === 'decoy' ? 'decoy' : 'lit';
    b.classList.remove(cls); void b.offsetWidth; b.classList.add(cls);
    if (kind === 'decoy') ctx.sfx('zap'); else ctx.sfx('good', { pitch: glyphPitch(g) });
    after(dur, () => b.classList.remove(cls));
  }

  function startRound(r, fresh) {
    round = r;
    data = generateRound(p, r, rng);
    layout = data.layout.slice();
    entered = [];
    cursor = 0;
    hideBanner();
    buildGrid(layout);
    read('round').textContent = `${r + 1}/${R}`;
    read('len').textContent = `${data.sequence.length} GLYPHS`;
    read('mode').textContent = data.reverse ? 'REVERSE' : 'FORWARD';
    el.classList.toggle('ms-rev', data.reverse);
    renderLives();
    setPhase('standby', fresh ? 'INCOMING FRAGMENT' : 'RE-SYNCING FRAGMENT');
    renderTrack();
    const rev = data.reverse ? ' — enter it in REVERSE order' : '';
    ctx.setStatus(`Round ${r + 1}/${R} · Watch the sequence${hasDecoys && p.distractors[r] ? ' (ignore orange glitches)' : ''}${rev}`);
    if (data.reverse) showBanner('REVERSE RECALL ROUND', 'warn');
    after(data.reverse ? 1700 : 1100, () => { hideBanner(); playback(data.timeline, startRecall); });
  }

  function playback(timeline, done) {
    setPhase('playback', 'PLAYBACK');
    ctx.sfx('scan');
    const lead = 450;
    let stepNo = 0;
    timeline.forEach((ev) => after(lead + ev.t, () => {
      flash(ev.glyph, ev.kind, ev.dur);
      if (ev.kind === 'step') read('phase').textContent = `PLAYBACK ${String(++stepNo).padStart(2, '0')}/${String(data.sequence.length).padStart(2, '0')}`;
    }));
    const end = lead + timeline[timeline.length - 1].t + timeline[timeline.length - 1].dur + 350;
    after(end, done);
  }

  function startRecall() {
    const go = () => {
      setPhase('recall', data.reverse ? 'RECALL · REVERSE ORDER' : 'RECALL');
      renderTrack();
      ctx.setStatus(`Round ${round + 1}/${R} · Repeat the ${data.sequence.length} glyphs${data.reverse ? ' in REVERSE order (last flash first)' : ' in order'}`);
      ctx.timer.start(data.recallSec, () => { if (!finished && !destroyed) wrong('RECALL WINDOW CLOSED'); });
      ctx.sfx('click');
      if (autoSolve) feed();
    };
    if (data.shuffledLayout) {
      setPhase('shuffle', 'RELOCATING GLYPHS');
      ctx.sfx('whoosh');
      relocate(data.shuffledLayout);
      after(650, go);
    } else go();
  }

  function press(g) {
    if (phase !== 'recall' || finished || ctx.isPaused()) return;
    const res = checkInput(data.expected, entered, g);
    const b = tiles.get(g);
    if (res === 'wrong') {
      b.classList.remove('bad'); void b.offsetWidth; b.classList.add('bad');
      wrong('SEQUENCE MISMATCH');
      return;
    }
    entered.push(g);
    ctx.sfx('good', { pitch: glyphPitch(g) });
    b.classList.remove('ok'); void b.offsetWidth; b.classList.add('ok');
    renderTrack();
    if (res === 'done') roundClear();
  }

  function wrong(reason) {
    setPhase('result', reason);
    ctx.timer.stop();
    ctx.sfx('bad');
    mistakes++;
    ctx.mistake();
    const left = ctx.damage(p.damage);
    el.classList.remove('glitch'); void el.offsetWidth; el.classList.add('glitch');
    renderLives();
    if (left <= 0) { finished = true; return; }
    if (mistakes > p.maxMistakes) {
      finished = true;
      showBanner('MEMORY CORE CORRUPTED', 'bad');
      after(700, () => ctx.fail('Too many corrupted recalls — the memory core locked down'));
      return;
    }
    const remaining = p.maxMistakes - mistakes;
    showBanner(`${reason} · NEW SEQUENCE INCOMING`, 'bad');
    ctx.setStatus(`Corrupted. ${remaining === 0 ? 'Last chance — one more error fails the recovery.' : `${remaining} more error${remaining > 1 ? 's' : ''} allowed.`}`);
    after(1600, () => startRound(round, false));
  }

  function roundClear() {
    setPhase('result', 'FRAGMENT RESTORED');
    const tl = ctx.timer.remaining();
    if (tl !== null && tl < data.recallSec * 0.4) fastRecall = false;
    ctx.sfx('checkpoint');
    el.classList.remove('restored'); void el.offsetWidth; el.classList.add('restored');
    const lastRound = round === R - 1;
    showBanner(lastRound ? 'MEMORY ARCHIVE RESTORED' : `FRAGMENT ${round + 1}/${R} RESTORED`, 'ok');
    if (lastRound) {
      finished = true;
      after(900, () => ctx.complete({
        message: 'Memory archive reconstructed',
        bonus: {
          flawless: { label: 'No corrupted recalls', achieved: mistakes === 0 },
          quick: { label: 'Every recall with 40%+ time to spare', achieved: fastRecall },
        },
      }));
      return;
    }
    ctx.timer.stop();
    after(1300, () => startRound(round + 1, true));
  }

  function feed() {
    const seq = data.expected.slice(entered.length);
    seq.forEach((g, i) => after(1500 * (i + 1), () => press(g))); // ~60 ms apart while auto-solving
  }

  function focusCursor() {
    tiles.forEach((b) => (b.tabIndex = -1));
    const b = tiles.get(layout[cursor]);
    if (b) { b.tabIndex = 0; b.focus(); }
  }

  startRound(0, true);

  return {
    destroy() { destroyed = true; cancelAnimationFrame(raf); cancelAll(); },
    hint() {
      if (phase !== 'recall' || finished) return null;
      ctx.timer.stop();
      entered = [];
      renderTrack();
      const steps = data.sequence.map((g, i) => ({ kind: 'step', glyph: g, step: i, t: i * (p.flashMs + p.gapMs + 120), dur: p.flashMs + 60 }));
      playback(steps, () => {
        setPhase('recall', data.reverse ? 'RECALL · REVERSE ORDER' : 'RECALL');
        renderTrack();
        ctx.timer.start(data.recallSec, () => { if (!finished && !destroyed) wrong('RECALL WINDOW CLOSED'); });
      });
      return `Replaying the clean fragment (no glitches)${data.reverse ? ' — remember to enter it BACKWARDS' : ''}. Your entry restarts from the first glyph.`;
    },
    onKey(e) {
      const n = layout.length, cols = columnsFor(n);
      const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key];
      if (mv !== undefined) {
        e.preventDefault();
        const nc = cursor + mv;
        if (nc >= 0 && nc < n && !(Math.abs(mv) === 1 && Math.floor(nc / cols) !== Math.floor(cursor / cols))) cursor = nc;
        focusCursor();
        ctx.sfx('hover');
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        focusCursor();
        press(layout[cursor]);
      }
    },
    pause() {}, resume() { last = performance.now(); },
    debugSolve() {
      autoSolve = true;
      if (phase === 'recall') feed();
    },
  };
}
