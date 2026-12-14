// LEVEL 0 · Boot Diagnostics (Medical Bay) — the tutorial console that teaches how mission consoles work.
import './diagnostics.css';
import { PARAMS as P, generateDiagnostics, pressSwitch, holdStep } from './diagnostics.logic.js';

export const id = 'diagnostics';
export const PARAMS = P;

export function mount(root, ctx) {
  const p = ctx.variant === 'final' ? P.final[ctx.difficulty] || P.final.hard : P[ctx.difficulty] || P.hard;
  const { systems, order } = generateDiagnostics(p, ctx.rng);
  const n = systems.length;
  const steady = p.showMode === 'steady';
  const rank = []; order.forEach((idx, k) => { rank[idx] = k + 1; }); // switch idx -> its number in the order

  root.innerHTML = `
    <div class="pz-diagnostics">
      <div class="dg-bolt"><span class="dg-who">BOLT&gt;</span><span class="dg-say" aria-live="polite"></span><i class="dg-caret"></i></div>
      <div class="dg-steps">
        <span class="dg-step on" data-s="1"><b>01</b> SYSTEM SWITCHES</span>
        <span class="dg-step" data-s="2"><b>02</b> BOOT SEQUENCE</span>
      </div>
      <div class="dg-bank" style="--n:${n};--pc:${n === 4 ? 2 : 3}">
        ${systems.map((s, i) => `
          <button class="dg-sw" type="button" data-i="${i}" aria-label="${s.label} switch">
            <span class="dg-lamp"><b>${rank[i]}</b></span>
            <span class="dg-slot"><i class="dg-knob"></i></span>
            <span class="dg-name">${s.label}</span>
            <span class="dg-code">${s.code}</span>
            <span class="dg-st">OFFLINE</span>
          </button>`).join('')}
      </div>
      <div class="dg-row">
        ${steady ? '<span class="dg-tip">Lamp numbers = activation order</span>' : '<button class="mp-btn dg-show" type="button">&#9673; Show order again</button>'}
        <span class="dg-count">BUS <b data-r="count">0/${n}</b></span>
      </div>
      <div class="dg-boot locked">
        <button class="dg-hold" type="button" disabled aria-label="Hold to boot">
          <span class="dg-fill"></span>
          <span class="dg-hold-txt">HOLD TO BOOT</span>
        </button>
        <div class="dg-gauge"><i></i><span>CORE CHARGE <b data-r="pct">0%</b></span></div>
      </div>
    </div>`;
  const el = root.querySelector('.pz-diagnostics');
  const say = el.querySelector('.dg-say');
  const sws = [...el.querySelectorAll('.dg-sw')];
  const holdBtn = el.querySelector('.dg-hold');
  const showBtn = el.querySelector('.dg-show');
  const read = (k) => el.querySelector(`[data-r="${k}"]`);

  // ---- pausable clock
  let clock = 0, last = performance.now(), raf = 0, destroyed = false, finished = false, fast = false;
  let tasks = [];
  const after = (ms, fn) => tasks.push({ at: clock + (fast ? ms * 0.05 : ms), fn });

  let progress = 0, stage = 'switches', busy = false, errors = 0, fill = 0, holding = false, releasedEarly = false;
  let cursor = 0;

  function bolt(text, mood = '') {
    say.textContent = text;
    el.querySelector('.dg-bolt').dataset.mood = mood;
  }
  function objective() {
    ctx.setStatus(stage === 'switches'
      ? `Step 1/2 · Activate the systems in the order the indicator lights show (${progress}/${n})`
      : 'Step 2/2 · Hold the BOOT button until the core charge is full');
  }

  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (!ctx.isPaused() && !destroyed) {
      clock += dt * 1000;
      const due = tasks.filter((t) => t.at <= clock);
      if (due.length) { tasks = tasks.filter((t) => t.at > clock); due.sort((a, b) => a.at - b.at).forEach((t) => !destroyed && t.fn()); }
      if (stage === 'boot' && !finished) tickBoot(dt);
    }
    if (!destroyed) raf = requestAnimationFrame(frame);
  }

  function renderSwitches() {
    sws.forEach((b, i) => {
      const on = order.slice(0, progress).includes(i);
      b.classList.toggle('on', on);
      b.querySelector('.dg-st').textContent = on ? 'ONLINE' : 'OFFLINE';
      b.setAttribute('aria-pressed', String(on));
    });
    read('count').textContent = `${progress}/${n}`;
    objective();
    el.classList.toggle('dg-steady', steady);
  }

  function playOrder(then) {
    busy = true;
    el.classList.add('dg-playing');
    if (showBtn) showBtn.disabled = true;
    const gap = p.flashMs;
    ctx.sfx('scan');
    order.forEach((idx, k) => {
      after(350 + k * gap, () => {
        const lamp = sws[idx];
        lamp.classList.add('cue');
        ctx.sfx('tick');
        after(gap * 0.75, () => lamp.classList.remove('cue'));
      });
    });
    after(350 + n * gap + 100, () => {
      busy = false;
      el.classList.remove('dg-playing');
      if (showBtn) showBtn.disabled = false;
      then?.();
    });
  }

  function press(i) {
    if (stage !== 'switches' || busy || finished || ctx.isPaused()) return;
    const r = pressSwitch({ order, progress }, i);
    if (r.result === 'ignored') { ctx.sfx('locked'); return; }
    if (r.result === 'wrong') {
      errors++;
      ctx.mistake(); // tutorial: no energy damage on any difficulty
      ctx.sfx('bad');
      const b = sws[i];
      b.classList.remove('err'); void b.offsetWidth; b.classList.add('err');
      progress = 0;
      busy = true;
      after(450, () => {
        renderSwitches();
        bolt(`Oops — ${systems[i].label} wasn't next, so the bus reset. Watch the lights again!`, 'sad');
        ctx.sfx('boltSad');
        if (steady) {
          el.classList.remove('dg-pulse'); void el.offsetWidth; el.classList.add('dg-pulse');
          after(900, () => { busy = false; });
        } else playOrder(() => bolt('Your turn — flip the switches in the order the lights showed.'));
      });
      return;
    }
    progress = r.progress;
    ctx.sfx('powerup', { pitch: 0.8 + progress * 0.12 });
    renderSwitches();
    if (r.result === 'done') {
      stage = 'boot';
      ctx.sfx('checkpoint');
      el.querySelector('.dg-boot').classList.remove('locked');
      el.querySelector('[data-s="1"]').classList.add('done');
      el.querySelector('[data-s="2"]').classList.add('on');
      holdBtn.disabled = false;
      objective();
      bolt(`All systems green! Now press and HOLD the boot button${ctx.isTouch ? '' : ' (or hold Space)'} until the bar is full.`, 'happy');
      if (!fast) holdBtn.focus({ preventScroll: true });
    } else {
      bolt(`${systems[i].label} online. ${n - progress} to go${steady ? ' — follow the lamp numbers.' : '.'}`);
    }
  }

  function tickBoot(dt) {
    const before = fill;
    fill = holdStep(fill, dt, holding || fast, p);
    if (holding && Math.floor(fill * 10) !== Math.floor(before * 10)) ctx.sfx('tick');
    el.querySelector('.dg-fill').style.transform = `scaleX(${fill})`;
    el.querySelector('.dg-gauge i').style.width = `${fill * 100}%`;
    read('pct').textContent = `${Math.round(fill * 100)}%`;
    holdBtn.classList.toggle('held', holding);
    if (fill >= 1) {
      finished = true;
      holding = false;
      el.classList.add('booted');
      el.querySelector('.dg-hold-txt').textContent = 'SYSTEMS ONLINE';
      ctx.sfx('unlock');
      bolt('Boot complete! See? Every console works like this — follow the status line, and ask me (H) if you get stuck.', 'happy');
      after(700, () => ctx.complete({
        message: 'Medical bay systems online',
        bonus: {
          noErrors: { label: 'No wrong switches', achieved: errors === 0 },
          steadyHand: { label: 'Booted in one continuous hold', achieved: !releasedEarly },
        },
      }));
    }
  }

  function startHold() {
    if (stage !== 'boot' || finished || holding) return;
    holding = true;
    ctx.sfx('hum');
    bolt('Charging the core… keep holding!');
  }
  function stopHold() {
    if (!holding) return;
    holding = false;
    if (!finished && fill < 1) {
      releasedEarly = true;
      ctx.sfx('powerdown');
      bolt(`Keep holding — the charge drains${p.drainPerSec >= 1 ? ' fast' : ''} when you let go!`, 'sad');
    }
  }

  sws.forEach((b, i) => b.addEventListener('click', (e) => { if (e.detail === 0) return; cursor = i; press(i); }));
  showBtn?.addEventListener('click', () => {
    if (busy || stage !== 'switches') return;
    progress = 0; renderSwitches();
    bolt('Replaying the order. The bus resets — start again from the first light.');
    playOrder(() => bolt('Your turn — flip the switches in that order.'));
  });
  holdBtn.addEventListener('pointerdown', (e) => { e.preventDefault(); try { holdBtn.setPointerCapture(e.pointerId); } catch {} startHold(); });
  holdBtn.addEventListener('pointerup', stopHold);
  holdBtn.addEventListener('pointercancel', stopHold);
  holdBtn.addEventListener('lostpointercapture', stopHold);
  holdBtn.addEventListener('contextmenu', (e) => e.preventDefault());
  const onKeyUp = (e) => { if (e.key === ' ' || e.key === 'Enter') stopHold(); };
  window.addEventListener('keyup', onKeyUp);
  const onBlur = () => stopHold();
  window.addEventListener('blur', onBlur);

  renderSwitches();
  if (p.timer) ctx.timer.start(p.timer);
  bolt('Hi Luna! This med-bay console is cold. Watch the indicator lights…');
  if (steady) {
    playOrder(() => bolt('Flip the switches in the order the lamp numbers show: 1, then 2, then 3…'));
  } else {
    playOrder(() => bolt('Now flip the switches in the order the lights flashed. (You can replay it.)'));
  }
  raf = requestAnimationFrame(frame);

  function focusSw(i) { sws.forEach((b, k) => (b.tabIndex = k === i ? 0 : -1)); sws[i].focus(); }

  return {
    destroy() {
      destroyed = true; cancelAnimationFrame(raf); tasks = [];
      window.removeEventListener('keyup', onKeyUp); window.removeEventListener('blur', onBlur);
    },
    hint() {
      if (finished) return null;
      if (stage === 'boot') return `Press and hold the BOOT button${ctx.isTouch ? '' : ' (or hold Space)'} without letting go — ${p.holdSec} seconds fills the bar.`;
      const next = order[progress];
      sws[next].classList.remove('hinted'); void sws[next].offsetWidth; sws[next].classList.add('hinted');
      return `Next switch: ${systems[next].label} — switch ${next + 1} of ${n} (counting left to right).`;
    },
    onKey(e) {
      if (stage === 'boot') {
        if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) startHold(); }
        return;
      }
      if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); cursor = (cursor + n - 1) % n; focusSw(cursor); ctx.sfx('hover'); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); cursor = (cursor + 1) % n; focusSw(cursor); ctx.sfx('hover'); }
      else if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (document.activeElement === showBtn) showBtn.click(); else { focusSw(cursor); press(cursor); } }
      else if (/^[1-9]$/.test(e.key) && +e.key <= n) { e.preventDefault(); cursor = +e.key - 1; focusSw(cursor); press(cursor); }
    },
    pause() { stopHold(); },
    resume() { last = performance.now(); },
    debugSolve() {
      fast = true;
      const run = () => {
        if (destroyed || finished) return;
        if (stage === 'switches') { if (!busy) press(order[progress]); after(60, run); }
      };
      run();
    },
  };
}
