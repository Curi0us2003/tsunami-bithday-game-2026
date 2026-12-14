// LEVEL 1 · Power Restoration (Engineering) — rotate circuit tiles to route power to the generator.
import './circuit.css';
import {
  PARAMS as P, moveBudget, generateCircuit, scramble, power, goalMet, findHint,
  rotCW, rotate, cwTurns, pieceKind,
} from './circuit.logic.js';

export const id = 'circuit';
export const PARAMS = { normal: P.normal, hard: P.hard, insane: P.insane, final: P.final };

const ARM_D = ['M50 50V-2', 'M50 50H102', 'M50 50V102', 'M50 50H-2'];
const ARM_END = [[50, 6], [94, 50], [50, 94], [6, 50]];

function armsPath(mask) {
  let d = '';
  for (let a = 0; a < 4; a++) if ((mask >> a) & 1) d += ARM_D[a];
  return d;
}

function tileSvg(sol, kind) {
  const path = armsPath(sol);
  const sparks = [0, 1, 2, 3].filter((a) => (sol >> a) & 1)
    .map((a) => `<g class="ck-spark" data-a="${a}" transform="translate(${ARM_END[a][0]} ${ARM_END[a][1]})"><circle r="7"/><path d="M-9 -3L-2 -1L-6 6M9 3L2 1L6 -6"/></g>`).join('');
  let core = '';
  if (kind === 'source') {
    core = `<g class="ck-src"><polygon points="50,22 74,36 74,64 50,78 26,64 26,36"/><path d="M54 30L42 52H52L46 70L60 46H50Z"/></g>`;
  } else if (kind === 'gen') {
    core = `<g class="ck-gen"><circle class="ck-gen-ring" cx="50" cy="50" r="30"/><g class="ck-rotor"><path d="M50 26V40M50 60V74M26 50H40M60 50H74M33 33L43 43M57 57L67 67M67 33L57 43M43 57L33 67"/></g><circle class="ck-gen-core" cx="50" cy="50" r="9"/></g>`;
  } else {
    const pk = pieceKind(sol);
    core = pk === 'end' ? '<rect class="ck-node" x="38" y="38" width="24" height="24"/>' :
      pk === 'tee' || pk === 'cross' ? '<circle class="ck-node" cx="50" cy="50" r="10"/>' : '';
  }
  return `<svg viewBox="0 0 100 100" aria-hidden="true"><g class="ck-rot">
    <path class="ck-case" d="${path}"/><path class="ck-core" d="${path}"/><path class="ck-flow" d="${path}"/>${core}${sparks}</g></svg>`;
}

export function mount(root, ctx) {
  const p = ctx.variant === 'final' ? P.final[ctx.difficulty] || P.final.hard : P[ctx.difficulty] || P.hard;
  const rng = ctx.rng;
  const R = p.rounds.length;
  const full = p.rule === 'full';
  ctx.setSize(p.rounds[R - 1] >= 8 ? 'wide' : 'normal');

  root.innerHTML = `
    <div class="pz-circuit${ctx.isTouch ? ' ck-touch' : ''}">
      <div class="ck-hud">
        <div class="ck-read"><span>ROUND</span><b data-r="round">1/${R}</b></div>
        <div class="ck-read ck-moves"><span>MOVES LEFT</span><b data-r="moves">--</b><i class="ck-mbar"><u></u></i></div>
        <div class="ck-read"><span>${full ? 'GRID POWER' : 'GENERATOR'}</span><b data-r="pw">--</b></div>
        <div class="ck-read ck-leakread"><span>LEAKS</span><b data-r="leaks">0</b></div>
      </div>
      <div class="ck-rule ${full ? 'ck-rule-full' : ''}">
        <span class="ck-tag">${full ? 'ZERO-LEAK PROTOCOL' : 'ROUTING PROTOCOL'}</span>
        <span>${full ? 'Power <b>every</b> tile &middot; no open arm may face a dead end' : 'Connect the <b class="y">power source</b> to the <b class="c">central generator</b>'}</span>
      </div>
      <div class="ck-stage">
        <div class="ck-board" role="grid" aria-label="Circuit board"></div>
        <div class="ck-banner hidden"></div>
      </div>
      <div class="ck-ctrl">
        <button class="mp-btn ck-dir" type="button" aria-pressed="false">TAP: ROTATE &#8635;</button>
        <span class="ck-legend">${ctx.isTouch ? 'Tap a tile to rotate &middot; toggle for counter-clockwise' : 'Click &#8635; &middot; Right-click / Shift+click &#8634; &middot; Arrows + Space'}</span>
      </div>
    </div>`;
  const el = root.querySelector('.pz-circuit');
  const boardEl = el.querySelector('.ck-board');
  const banner = el.querySelector('.ck-banner');
  const dirBtn = el.querySelector('.ck-dir');
  const read = (k) => el.querySelector(`[data-r="${k}"]`);

  let round = 0, board = null, tiles = [], steps = [], budget = 0, movesUsed = 0;
  let cursor = 0, locked = true, destroyed = false, dead = false, ccwMode = false, autoSolve = false;
  let resets = 0, efficientAll = true;
  let btns = [];
  const timeouts = new Set();
  const later = (fn, ms) => { const t = setTimeout(() => { timeouts.delete(t); if (!destroyed && !dead) fn(); }, ms); timeouts.add(t); };

  function showBanner(text, kind = '') {
    banner.className = 'ck-banner ' + kind;
    banner.textContent = text;
    void banner.offsetWidth; banner.classList.add('show');
  }
  const hideBanner = () => { banner.className = 'ck-banner hidden'; };

  function build() {
    const n = board.size;
    boardEl.style.setProperty('--n', n);
    boardEl.innerHTML = '';
    btns = [];
    for (let i = 0; i < n * n; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ck-tile';
      b.setAttribute('role', 'gridcell');
      const kind = i === board.source ? 'source' : i === board.gen ? 'gen' : 'pipe';
      if (kind !== 'pipe') b.classList.add('ck-fixed', 'ck-' + kind);
      b.tabIndex = i === cursor ? 0 : -1;
      b.innerHTML = tileSvg(board.sol[i], kind);
      b.addEventListener('click', (e) => { if (e.detail === 0) return; setCursor(i, false); turn(i, e.shiftKey !== ccwMode ? -1 : 1); });
      b.addEventListener('contextmenu', (e) => { e.preventDefault(); setCursor(i, false); turn(i, -1); });
      boardEl.appendChild(b);
      btns.push(b);
    }
    steps = tiles.map((m, i) => cwTurns(board.sol[i], m));
    btns.forEach((b, i) => setAngle(i, false));
  }
  function setAngle(i, animate = true) {
    const g = btns[i].querySelector('.ck-rot');
    if (!animate) g.style.transition = 'none';
    g.style.transform = `rotate(${steps[i] * 90}deg)`;
    if (!animate) { void g.getBoundingClientRect(); g.style.transition = ''; }
  }

  function render() {
    const n = board.size;
    const pw = power(board, tiles);
    const leakSet = new Map();
    for (const { i, d } of pw.leaks) { if (!leakSet.has(i)) leakSet.set(i, []); leakSet.get(i).push(d); }
    for (let i = 0; i < n * n; i++) {
      const b = btns[i];
      b.classList.toggle('on', !!pw.powered[i]);
      const lk = leakSet.get(i) || [];
      b.classList.toggle('leak', lk.length > 0);
      const s = ((steps[i] % 4) + 4) % 4;
      b.querySelectorAll('.ck-spark').forEach((sp) => {
        const actual = (+sp.dataset.a + s) % 4;
        sp.classList.toggle('lk', lk.includes(actual));
      });
      const x = i % n, y = (i / n) | 0;
      b.setAttribute('aria-label', `Row ${y + 1} column ${x + 1}: ${i === board.source ? 'power source' : i === board.gen ? 'generator' : pieceKind(tiles[i])}${pw.powered[i] ? ', powered' : ''}${lk.length ? ', leaking' : ''}`);
    }
    const left = budget - movesUsed;
    read('round').textContent = `${round + 1}/${R}`;
    read('moves').textContent = `${Math.max(0, left)}/${budget}`;
    el.querySelector('.ck-mbar u').style.width = `${Math.max(0, left / budget) * 100}%`;
    el.querySelector('.ck-moves').classList.toggle('low', left <= Math.max(3, budget * 0.15));
    read('pw').textContent = full ? `${Math.round((pw.count / (n * n)) * 100)}%` : pw.genOn ? 'ONLINE' : 'OFFLINE';
    read('pw').classList.toggle('ok', pw.genOn);
    read('leaks').textContent = pw.leaks.length;
    el.querySelector('.ck-leakread').classList.toggle('bad', pw.leaks.length > 0);
    boardEl.classList.toggle('gen-on', pw.genOn);
    return pw;
  }

  function setStatus() {
    const tag = `Round ${round + 1}/${R} · ${board.size}×${board.size}`;
    ctx.setStatus(full ? `${tag} · Power the whole grid with zero leaks` : `${tag} · Route power from the source to the generator`);
  }

  function startRound(r, fresh = true) {
    round = r;
    hideBanner();
    if (fresh) {
      board = generateCircuit({ size: p.rounds[r], rule: p.rule }, rng);
      tiles = board.tiles.slice();
      if (p.timer) ctx.timer.start(p.timer[r], onTimeout);
    }
    budget = moveBudget(board.minMoves, p);
    movesUsed = 0;
    cursor = Math.min(cursor, board.size * board.size - 1);
    build();
    render();
    setStatus();
    locked = false;
    boardEl.classList.remove('solved', 'reset');
    if (autoSolve) later(solveNow, 250);
  }

  function rescramble(reason) {
    resets++;
    efficientAll = false;
    locked = true;
    boardEl.classList.add('reset');
    showBanner(reason, 'bad');
    later(() => {
      const s = scramble(board, rng, { minRequired: full ? 2 * board.size : Math.ceil(board.size * 1.4) });
      tiles = s.tiles; board.minMoves = s.min;
      startRound(round, false);
    }, 1100);
  }

  function penalty() {
    ctx.mistake();
    const left = ctx.damage(p.damage);
    if (left <= 0) { dead = true; return true; }
    return false;
  }

  function onTimeout() {
    if (destroyed || dead) return;
    locked = true;
    ctx.sfx('alarm');
    if (p.timerExpiry === 'fail') { dead = true; ctx.fail('Power window closed — the generator never came online'); return; }
    if (penalty()) return;
    ctx.timer.start(p.timer[round], onTimeout);
    rescramble('TIME OUT · GRID RESCRAMBLED');
  }

  function turn(i, dir) {
    if (locked || ctx.isPaused()) return;
    if (board.fixed[i]) { ctx.sfx('locked'); btns[i].classList.remove('nope'); void btns[i].offsetWidth; btns[i].classList.add('nope'); return; }
    tiles[i] = dir > 0 ? rotCW(tiles[i]) : rotate(tiles[i], 3);
    steps[i] += dir;
    setAngle(i);
    movesUsed++;
    ctx.sfx('rotate', { pitch: dir > 0 ? 1 : 0.85 });
    const before = btns[i].classList.contains('on');
    const pw = render();
    if (!before && pw.powered[i]) ctx.sfx('zap');
    if (goalMet(board, tiles, p.rule)) return roundSolved();
    if (movesUsed >= budget) outOfMoves();
  }

  function outOfMoves() {
    locked = true;
    ctx.sfx('powerdown');
    if (p.outOfMoves === 'fail') {
      ctx.mistake(); ctx.damage(p.damage);
      dead = true;
      ctx.fail('Move budget exhausted — the circuit overloaded');
      return;
    }
    if (penalty()) return;
    rescramble('OVERLOAD · MOVE BUDGET SPENT · RESCRAMBLING');
  }

  function roundSolved() {
    locked = true;
    if (movesUsed > budget * 0.75) efficientAll = false;
    ctx.sfx('powerup');
    boardEl.classList.add('solved');
    const last = round === R - 1;
    showBanner(last ? 'GENERATOR ONLINE' : `ROUND ${round + 1} CLEAR · ${movesUsed}/${budget} MOVES`, 'ok');
    later(() => {
      if (!last) { ctx.sfx('checkpoint'); startRound(round + 1); return; }
      ctx.complete({
        message: full ? 'Grid sealed — zero leaks, full power' : 'Power restored to the main generator',
        bonus: {
          efficient: { label: 'Every round within 75% of the move budget', achieved: efficientAll },
          noResets: { label: 'No overloads or resets', achieved: resets === 0 },
        },
      });
    }, autoSolve ? 500 : 1300);
  }

  function solveNow() {
    if (locked || !board) return;
    tiles = board.sol.slice();
    steps = tiles.map((m, i) => steps[i] + cwTurns(rotate(board.sol[i], steps[i]), m));
    btns.forEach((b, i) => setAngle(i));
    render();
    roundSolved();
  }

  function setCursor(i, focus = true) {
    if (btns[cursor]) btns[cursor].tabIndex = -1;
    cursor = i;
    btns[i].tabIndex = 0;
    btns.forEach((b, k) => b.classList.toggle('cur', k === i && focus));
    if (focus) btns[i].focus({ preventScroll: false });
  }

  dirBtn.addEventListener('click', () => {
    ccwMode = !ccwMode;
    dirBtn.setAttribute('aria-pressed', String(ccwMode));
    dirBtn.innerHTML = ccwMode ? 'TAP: ROTATE &#8634;' : 'TAP: ROTATE &#8635;';
    dirBtn.classList.toggle('mp-primary', ccwMode);
    ctx.sfx('click');
  });

  startRound(0);

  return {
    destroy() { destroyed = true; timeouts.forEach(clearTimeout); timeouts.clear(); },
    hint() {
      if (!board || locked) return null;
      const h = findHint(board, tiles, p.rule);
      if (!h) return null;
      const n = board.size, x = h.i % n, y = (h.i / n) | 0;
      btns[h.i].classList.remove('hinted'); void btns[h.i].offsetWidth; btns[h.i].classList.add('hinted');
      later(() => btns[h.i]?.classList.remove('hinted'), 3500);
      const turns = h.cw === 3 ? '1 counter-clockwise turn (or 3 clockwise)' : `${h.cw} clockwise turn${h.cw > 1 ? 's' : ''}`;
      return `The ${pieceKind(tiles[h.i])} at row ${y + 1}, column ${x + 1} is wrong — it needs ${turns}.`;
    },
    onKey(e) {
      if (!board) return;
      const n = board.size;
      const x = cursor % n, y = (cursor / n) | 0;
      const mv = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (mv) {
        e.preventDefault();
        const nx = Math.max(0, Math.min(n - 1, x + mv[0])), ny = Math.max(0, Math.min(n - 1, y + mv[1]));
        setCursor(ny * n + nx);
        ctx.sfx('hover');
        return;
      }
      if (e.key === ' ' || e.key === 'Enter' || e.key === 'e' || e.key === 'E') {
        e.preventDefault(); setCursor(cursor); turn(cursor, e.shiftKey ? -1 : 1);
      } else if (e.key === 'q' || e.key === 'Q') {
        e.preventDefault(); setCursor(cursor); turn(cursor, -1);
      }
    },
    debugSolve() { autoSolve = true; solveNow(); },
  };
}
