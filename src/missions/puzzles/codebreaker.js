// LEVEL 3 — "The Airlock": decrypt the airlock security code from clue terminals
// scattered around the Security Chamber. Logic lives in ./codebreaker.logic.js.
import './codebreaker.css';
import { PARAMS, prepare, findDeduction, readState } from './codebreaker.logic.js';

export const id = 'codebreaker';
export { PARAMS, prepare };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

export function mount(root, ctx) {
  ctx.setSize('wide');
  const st = readState(ctx.data, () => prepare(ctx.difficulty, ctx.rng.fork(7), ctx.variant));
  const { prepared } = st;
  const P = PARAMS[ctx.difficulty] || PARAMS[prepared.difficulty] || PARAMS.hard;
  const L = prepared.length;
  const code = prepared.code;

  let entry = new Array(L).fill(null);
  let cursor = 0;
  let attemptsLeft = P.attempts;
  let done = false;
  const history = [];
  const grid = Array.from({ length: L }, () => new Array(10).fill(0)); // 0 open, 1 crossed, 2 locked-in

  const wrap = document.createElement('div');
  wrap.className = 'pz-codebreaker';
  wrap.innerHTML = `
    <div class="cb-layout">
      <section class="cb-frame cb-pad" aria-label="Clue data-pad">
        <header class="cb-h"><span>DATA-PAD // AIRLOCK CLUES</span><b class="cb-readcount"></b></header>
        <div class="cb-legend"><span><i class="cb-pip lock"></i>LOCKED = right digit, right slot</span><span><i class="cb-pip drift"></i>DRIFTING = right digit, wrong slot</span></div>
        <p class="cb-rule">Every digit in the code is different.</p>
        <ol class="cb-clues"></ol>
      </section>
      <section class="cb-frame cb-gridbox" aria-label="Deduction grid">
        <header class="cb-h"><span>DEDUCTION GRID</span></header>
        <p class="cb-small">Tap: cross out · again: lock in · again: clear</p>
        <div class="cb-grid" role="grid"></div>
      </section>
      <section class="cb-frame cb-console" aria-label="Code entry">
        <header class="cb-h"><span>AIRLOCK OVERRIDE</span><b class="cb-attempts"></b></header>
        <div class="cb-slots"></div>
        <div class="cb-msg" aria-live="polite">ENTER ${L}-DIGIT CODE</div>
        <div class="cb-keys">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button class="cb-key" data-k="${d}">${d}</button>`).join('')}
          <button class="cb-key cb-del" data-k="del" aria-label="Delete">⌫</button>
          <button class="cb-key" data-k="0">0</button>
          <button class="cb-key cb-go" data-k="go" aria-label="Transmit code">⏎</button>
        </div>
        <ol class="cb-log" aria-label="Attempt log"></ol>
      </section>
    </div>`;
  root.appendChild(wrap);
  const $ = (s) => wrap.querySelector(s);

  // ---------- data-pad
  function renderClues() {
    $('.cb-readcount').textContent = `${st.read.length}/${prepared.clues.length} READ`;
    $('.cb-clues').innerHTML = prepared.clues.map((c) => {
      if (!st.isRead(c)) {
        return `<li class="cb-clue missing"><div class="cb-term">TERMINAL ${c.terminal}</div>
          <div class="cb-text">— NOT YET READ —<br><small>Return to the Security Chamber and find this terminal.</small></div></li>`;
      }
      let body;
      if (c.type === 'probe') {
        body = `<div class="cb-probe">${c.guess.map((d) => `<span class="cb-chip">${d}</span>`).join('')}
          <span class="cb-arrow">→</span>
          ${'<i class="cb-pip lock"></i>'.repeat(c.bulls)}${'<i class="cb-pip drift"></i>'.repeat(c.cows)}${c.bulls + c.cows === 0 ? '<i class="cb-pip none"></i>' : ''}
          <span class="cb-fb">${c.bulls} LOCKED · ${c.cows} DRIFTING</span></div>`;
      } else body = `<div class="cb-text">${esc(c.text).replace(/(\d+)/g, '<b>$1</b>')}</div>`;
      return `<li class="cb-clue" data-term="${c.terminal}"><div class="cb-term">TERMINAL ${c.terminal} · ${esc(c.label.toUpperCase())}</div>${body}</li>`;
    }).join('');
  }

  // ---------- grid
  function renderGrid() {
    const g = $('.cb-grid');
    g.style.setProperty('--cols', L);
    let html = '<span class="cb-gh"></span>' + Array.from({ length: L }, (_, i) => `<span class="cb-gh">S${i + 1}</span>`).join('');
    for (let d = 0; d < 10; d++) {
      html += `<span class="cb-gh cb-rowh">${d}</span>`;
      for (let i = 0; i < L; i++) {
        const s = grid[i][d];
        html += `<button class="cb-cell s${s}" data-slot="${i}" data-d="${d}" aria-label="Slot ${i + 1} digit ${d}: ${['open', 'crossed out', 'locked in'][s]}">${s === 1 ? '✕' : d}</button>`;
      }
    }
    g.innerHTML = html;
  }
  $('.cb-grid').addEventListener('click', (e) => {
    const b = e.target.closest('.cb-cell'); if (!b || done) return;
    const i = +b.dataset.slot, d = +b.dataset.d;
    grid[i][d] = (grid[i][d] + 1) % 3;
    if (grid[i][d] === 2) { // locking in a digit: one per slot, and fill the entry slot
      for (let k = 0; k < 10; k++) if (k !== d && grid[i][k] === 2) grid[i][k] = 0;
      entry[i] = d; renderSlots();
    }
    ctx.sfx(grid[i][d] === 1 ? 'click' : 'type');
    renderGrid();
    wrap.querySelector(`.cb-cell[data-slot="${i}"][data-d="${d}"]`)?.focus();
  });

  // ---------- entry
  function renderSlots() {
    $('.cb-slots').innerHTML = entry.map((d, i) =>
      `<button class="cb-slot${i === cursor ? ' cur' : ''}${d == null ? ' empty' : ''}" data-i="${i}" aria-label="Slot ${i + 1}${d == null ? ' empty' : ' ' + d}">${d == null ? '·' : d}<small>S${i + 1}</small></button>`).join('');
    $('.cb-attempts').innerHTML = Array.from({ length: P.attempts }, (_, i) => `<i class="cb-att${i < attemptsLeft ? ' on' : ''}"></i>`).join('') + `<span>${attemptsLeft} LEFT</span>`;
  }
  function renderLog() {
    $('.cb-log').innerHTML = history.map((h, n) => `<li><span class="cb-logn">#${n + 1}</span><span class="cb-logc">${h.guess.join(' ')}</span><span class="cb-logf">${h.fb}</span></li>`).join('');
  }
  const msg = (t, kind = '') => { const m = $('.cb-msg'); m.textContent = t; m.className = 'cb-msg ' + kind; };

  function typeDigit(d) {
    if (done) return;
    entry[cursor] = d;
    if (cursor < L - 1) cursor++;
    ctx.sfx('type'); renderSlots();
  }
  function del() {
    if (done) return;
    if (entry[cursor] == null && cursor > 0) cursor--;
    entry[cursor] = null;
    ctx.sfx('click'); renderSlots();
  }
  function move(dx) { cursor = Math.max(0, Math.min(L - 1, cursor + dx)); renderSlots(); }

  function submit() {
    if (done) return;
    if (entry.some((d) => d == null)) { msg('FILL EVERY SLOT FIRST', 'warn'); ctx.sfx('locked'); return; }
    if (new Set(entry).size !== L) { msg('REJECTED: DIGITS MUST ALL DIFFER', 'warn'); ctx.sfx('locked'); return; }
    const guess = entry.slice();
    const bulls = guess.filter((d, i) => d === code[i]).length;
    if (bulls === L) {
      done = true;
      wrap.classList.add('solved');
      msg('ACCESS GRANTED — AIRLOCK UNSEALED', 'ok');
      ctx.sfx('unlock');
      ctx.setStatus('Code accepted. The airlock is open!');
      ctx.complete({
        message: `Airlock code ${code.join('')} accepted`,
        bonus: {
          firstTry: { label: 'Cracked on the first attempt', achieved: history.length === 0 },
          allClues: { label: 'Read every terminal first', achieved: st.missing.length === 0 },
        },
      });
      return;
    }
    const common = guess.filter((d) => code.includes(d)).length;
    let fb;
    if (P.feedback === 'full') fb = `${bulls} LOCKED · ${common - bulls} DRIFTING`;
    else if (P.feedback === 'bulls') fb = `${bulls} IN PLACE`;
    else fb = 'REJECTED';
    history.push({ guess, fb });
    attemptsLeft--;
    ctx.mistake();
    ctx.damage(P.damage);
    ctx.sfx('bad');
    wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
    entry = new Array(L).fill(null); cursor = 0;
    renderSlots(); renderLog();
    if (attemptsLeft <= 0) {
      done = true;
      ctx.sfx('alarm');
      msg('SECURITY LOCKOUT', 'bad');
      ctx.fail('Security lockout — no attempts left');
      return;
    }
    msg(`ACCESS DENIED — ${fb}`, 'bad');
    ctx.setStatus(`Wrong code. ${attemptsLeft} attempt${attemptsLeft === 1 ? '' : 's'} before lockout.`);
  }

  $('.cb-keys').addEventListener('click', (e) => {
    const b = e.target.closest('[data-k]'); if (!b) return;
    const k = b.dataset.k;
    if (k === 'del') del(); else if (k === 'go') submit(); else typeDigit(+k);
  });
  $('.cb-slots').addEventListener('click', (e) => {
    const b = e.target.closest('.cb-slot'); if (!b || done) return;
    cursor = +b.dataset.i; ctx.sfx('click'); renderSlots();
  });

  renderClues(); renderGrid(); renderSlots(); renderLog();
  ctx.setStatus(st.missing.length
    ? `${st.missing.length} terminal${st.missing.length === 1 ? '' : 's'} unread — you can guess, or go back and read ${st.missing.length === 1 ? 'it' : 'them'}.`
    : `Deduce the ${L}-digit code from the clues. ${P.attempts} attempt${P.attempts === 1 ? '' : 's'} before lockout.`);
  ctx.timer.start(P.time, () => { done = true; ctx.sfx('alarm'); ctx.fail('Security lockout — time ran out'); });

  function flashCell(i, d) {
    const c = wrap.querySelector(`.cb-cell[data-slot="${i}"][data-d="${d}"]`);
    if (c) { c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); }
  }

  return {
    destroy() { wrap.remove(); },
    hint() {
      if (done) return null;
      const crossed = grid.map((row) => row.reduce((m, s, d) => (s === 1 ? m | (1 << d) : m), 0));
      const h = findDeduction(st.read, L, crossed, code, st.missing);
      if (h.slot != null) flashCell(h.slot, h.digit);
      return h.text;
    },
    onKey(e) {
      if (done) return;
      const onButton = e.target instanceof HTMLElement && e.target.closest('button');
      if (/^[0-9]$/.test(e.key)) { typeDigit(+e.key); e.preventDefault(); }
      else if (e.key === 'Backspace' || e.key === 'Delete') { del(); e.preventDefault(); }
      else if (e.key === 'ArrowLeft' && !onButton?.classList.contains('cb-cell')) { move(-1); e.preventDefault(); }
      else if (e.key === 'ArrowRight' && !onButton?.classList.contains('cb-cell')) { move(1); e.preventDefault(); }
      else if (e.key === 'Enter' && !onButton) { submit(); e.preventDefault(); }
    },
    debugSolve() {
      const click = (k) => wrap.querySelector(`.cb-keys [data-k="${k}"]`).click();
      wrap.querySelector('.cb-slot[data-i="0"]').click();
      for (let i = 0; i < L; i++) click(code[i]);
      click('go');
    },
  };
}
