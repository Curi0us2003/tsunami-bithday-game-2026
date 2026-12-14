// The holographic mission console. Every puzzle runs inside one of these.
// See ./CONTRACT.md for the ctx API puzzles receive.
import { audio } from '../core/audio.js';
import { makeRng, newSeed } from '../core/rng.js';
import './missionPanel.css';

const fmt = (s) => {
  s = Math.max(0, Math.ceil(s));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};

/**
 * @param {object} o
 * @param {object} o.puzzle       puzzle module ({ id, mount })
 * @param {string} o.title
 * @param {string} o.code         e.g. "MISSION 03"
 * @param {'normal'|'hard'|'insane'} o.difficulty
 * @param {string} [o.variant]    'standard' | 'final' (Level 7 asks for harder versions)
 * @param {number} [o.seed]
 * @param {object} [o.data]       level-specific data (e.g. clues the player collected)
 * @param {() => number} o.getEnergy
 * @param {(n:number) => number} o.damage   returns remaining energy
 * @param {(result) => void} o.onComplete
 * @param {(reason:string, retry:boolean) => void} o.onFail
 * @param {() => void} o.onAbort
 */
export function openMission(o) {
  const difficulty = o.difficulty || 'hard';
  const hintsAllowed = difficulty !== 'insane' && o.hintsAllowed !== false;
  const root = document.createElement('div');
  root.className = 'mp-overlay';
  root.innerHTML = `
    <div class="mp-panel" role="dialog" aria-modal="true" aria-label="${o.title}">
      <div class="mp-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <header class="mp-head">
        <div>
          <div class="mp-code">${o.code || 'MISSION'} <span class="mp-diff mp-diff-${difficulty}">${difficulty.toUpperCase()}</span></div>
          <h2 class="mp-title">${o.title}</h2>
          <div class="mp-status" aria-live="polite"></div>
        </div>
        <button class="mp-x" title="Pause (Esc)" aria-label="Pause">❚❚</button>
      </header>
      <div class="mp-bars">
        <div class="mp-meter mp-time hidden"><span class="mp-label">TIME</span><div class="mp-track"><i></i></div><b>--:--</b></div>
        <div class="mp-meter mp-energy"><span class="mp-label">ENERGY</span><div class="mp-track"><i></i></div><b>100</b></div>
      </div>
      <div class="mp-body"></div>
      <footer class="mp-foot">
        <button class="mp-hint" ${hintsAllowed ? '' : 'disabled'}>${hintsAllowed ? 'H · ASK BOLT FOR A HINT' : 'NO HINTS ON INSANE'}</button>
        <div class="mp-bolt" aria-live="polite"></div>
        <div class="mp-mistakes"></div>
      </footer>
      <div class="mp-boot"><div class="mp-boot-text">ESTABLISHING LINK</div><div class="mp-boot-bar"><i></i></div></div>
      <div class="mp-result hidden"></div>
      <div class="mp-pause hidden">
        <div class="mp-pause-box">
          <h3>MISSION PAUSED</h3>
          <button data-act="resume" class="mp-btn mp-primary">Resume</button>
          <button data-act="restart" class="mp-btn">Restart mission</button>
          <button data-act="abort" class="mp-btn">Abort &amp; return to ship</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(root);
  const $ = (s) => root.querySelector(s);
  const panel = $('.mp-panel');
  const body = $('.mp-body');

  let instance = null;
  let closed = false;
  let paused = false;
  let finished = false;
  let mistakes = 0;
  let hintsUsed = 0;
  let timer = null; // { total, left, onExpire }
  let raf = 0;
  let last = performance.now();
  let startedAt = performance.now();
  const seed = o.seed || newSeed();

  const setStatus = (t) => { $('.mp-status').textContent = t || ''; };
  const renderEnergy = () => {
    const e = Math.max(0, o.getEnergy());
    $('.mp-energy i').style.width = e + '%';
    $('.mp-energy b').textContent = Math.round(e);
    $('.mp-energy').classList.toggle('low', e <= 30);
  };
  const renderMistakes = () => { $('.mp-mistakes').textContent = mistakes ? `ERRORS ${mistakes}` : ''; };

  function loop(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (timer && !paused && !finished) {
      timer.left -= dt;
      const el = $('.mp-time');
      el.querySelector('i').style.width = Math.max(0, (timer.left / timer.total) * 100) + '%';
      el.querySelector('b').textContent = fmt(timer.left);
      const low = timer.left <= Math.min(10, timer.total * 0.25);
      el.classList.toggle('low', low);
      if (low && Math.ceil(timer.left) !== timer.lastTick) { timer.lastTick = Math.ceil(timer.left); audio.sfx('tick'); }
      if (timer.left <= 0) {
        const cb = timer.onExpire; timer = null;
        if (cb) cb(); else ctx.fail('Time ran out');
      }
    }
    raf = requestAnimationFrame(loop);
  }

  const ctx = {
    difficulty,
    variant: o.variant || 'standard',
    seed,
    rng: makeRng(seed),
    data: o.data || {},
    isTouch: matchMedia('(pointer: coarse)').matches,
    dev: !!o.dev,
    sfx: (name, opts) => audio.sfx(name, opts),
    setStatus,
    setSize: (size) => { panel.dataset.size = size; },
    isPaused: () => paused,
    timer: {
      start(sec, onExpire) {
        timer = { total: sec, left: sec, onExpire, lastTick: -1 };
        $('.mp-time').classList.remove('hidden');
      },
      stop() { timer = null; $('.mp-time').classList.add('hidden'); },
      add(sec) { if (timer) { timer.left = Math.min(timer.total, timer.left + sec); } },
      remaining: () => (timer ? timer.left : null),
    },
    damage(n) {
      const left = o.damage(n);
      renderEnergy();
      panel.classList.remove('hurt'); void panel.offsetWidth; panel.classList.add('hurt');
      if (left <= 0 && !finished) ctx.fail('Energy depleted');
      return left;
    },
    mistake(n = 1) { mistakes += n; renderMistakes(); },
    complete(result = {}) {
      if (finished || closed) return;
      finished = true;
      const timeLeft = timer ? Math.max(0, timer.left) : null;
      const timeTotal = timer ? timer.total : null;
      audio.sfx('success');
      showResult('ok', 'MISSION COMPLETE', result.message || 'System restored');
      setTimeout(() => {
        close();
        o.onComplete({
          mistakes, hintsUsed, timeLeft, timeTotal,
          seconds: (performance.now() - startedAt) / 1000,
          bonus: result.bonus || {}, extra: result.extra || {},
        });
      }, 1500);
    },
    fail(reason = 'Mission failed') {
      if (finished || closed) return;
      finished = true;
      audio.sfx('fail');
      const energyOut = o.getEnergy() <= 0;
      showResult('bad', 'MISSION FAILED', reason, true, energyOut);
    },
  };

  function showResult(kind, title, sub, buttons, energyOut) {
    const r = $('.mp-result');
    r.className = 'mp-result ' + kind;
    r.innerHTML = `<div class="mp-stamp">${title}</div><p>${sub}</p>` + (buttons ? `
      <div class="mp-result-btns">
        ${energyOut ? '' : '<button class="mp-btn mp-primary" data-act="retry">Retry mission</button>'}
        <button class="mp-btn" data-act="leave">${energyOut ? 'Reboot (restart level)' : 'Return to ship'}</button>
      </div>` : '');
    if (buttons) {
      r.querySelector('[data-act="leave"]').onclick = () => { close(); o.onFail(sub, false); };
      const retry = r.querySelector('[data-act="retry"]');
      if (retry) retry.onclick = () => { close(); o.onFail(sub, true); };
      setTimeout(() => (retry || r.querySelector('[data-act="leave"]')).focus(), 50);
    }
  }

  function mount() {
    renderEnergy(); renderMistakes();
    body.innerHTML = '';
    try {
      instance = o.puzzle.mount(body, ctx) || {};
    } catch (err) {
      console.error(err);
      body.innerHTML = `<p class="mp-error">This console crashed: ${err.message}</p>`;
      instance = {};
    }
    startedAt = performance.now();
  }

  function pause(on) {
    if (finished) return;
    paused = on;
    $('.mp-pause').classList.toggle('hidden', !on);
    if (on) { instance?.pause?.(); setTimeout(() => $('.mp-pause [data-act="resume"]').focus(), 30); }
    else instance?.resume?.();
    audio.sfx('click');
  }

  function close() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(raf);
    try { instance?.destroy?.(); } catch (e) { console.error(e); }
    window.removeEventListener('keydown', onKey, true);
    root.classList.add('closing');
    setTimeout(() => root.remove(), 220);
  }

  function onKey(e) {
    if (closed) return;
    if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); if (!finished) pause(!paused); return; }
    if (paused || finished) return;
    if ((e.key === 'h' || e.key === 'H') && !e.repeat && !(e.target instanceof HTMLInputElement)) { askHint(); e.preventDefault(); return; }
    instance?.onKey?.(e);
  }

  function askHint() {
    if (!hintsAllowed || finished) return;
    const h = instance?.hint?.();
    if (!h) return;
    hintsUsed++;
    audio.sfx('bolt');
    const b = $('.mp-bolt');
    b.textContent = '🤖 ' + h;
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }

  $('.mp-hint').onclick = askHint;
  $('.mp-x').onclick = () => pause(true);
  root.querySelector('.mp-pause').addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'resume') pause(false);
    if (act === 'restart') { paused = false; $('.mp-pause').classList.add('hidden'); restart(); }
    if (act === 'abort') { close(); o.onAbort(); }
  });

  function restart() {
    try { instance?.destroy?.(); } catch (e) { console.error(e); }
    timer = null; $('.mp-time').classList.add('hidden');
    finished = false; mistakes = 0;
    $('.mp-result').className = 'mp-result hidden';
    ctx.rng = makeRng(newSeed());
    mount();
  }

  window.addEventListener('keydown', onKey, true);
  audio.sfx('start');
  // boot animation, then mount the puzzle
  setTimeout(() => { $('.mp-boot').classList.add('done'); mount(); }, 750);
  raf = requestAnimationFrame(loop);

  return {
    close,
    pause,
    get ctx() { return ctx; },
    get instance() { return instance; },
    /** dev/testing: ask the puzzle to solve itself */
    debugSolve() { instance?.debugSolve?.(); },
  };
}
