// Door puzzles (simple, friendly) and the four corner arcade games of the Carefree Ship.
import { el, esc, wait } from '../ui/dom.js';
import { audio } from '../core/audio.js';
import { panel } from './panel.js';
import { pressLight, scrambleLights, lightsSolved, makeDials, turnDial, dialsSolved } from './logic.js';
import { RIDDLES, shuffle, pick } from './content.js';
import { heart } from '../entities/sprites.js';

const TAU = Math.PI * 2;
const COLORS = ['#ff4d6a', '#36e2ff', '#ffd24a', '#46f0a0', '#c084ff', '#ff9a2e'];
const SYMBOLS = ['★', '♥', '☾', '✦', '◆', '●'];

// ================================================================ door puzzles
/** Resolves true when the door's puzzle is solved. */
export function doorPuzzle(root, type) {
  const make = { lights: lightsPuzzle, dials: dialsPuzzle, wires: wiresPuzzle, riddle: riddlePuzzle }[type] || lightsPuzzle;
  return make(root);
}

function solvedFx(p, msg, text) {
  audio.sfx('unlock');
  msg.textContent = text; msg.className = 'cf-msg ok';
  p.node.querySelector('.cf-panel').classList.add('granted');
  setTimeout(() => p.close(true), 1000);
}

function lightsPuzzle(root) {
  const p = panel(root, { title: 'Light up the panel', kicker: 'DOOR PUZZLE', escValue: false });
  p.body.innerHTML = `<p class="cf-q small">Tapping a light flips it <b>and its neighbours</b>. Turn them all on.</p><div class="lo-grid"></div><p class="cf-msg">Moves: 0</p>`;
  const grid = p.body.querySelector('.lo-grid'), msg = p.body.querySelector('.cf-msg');
  let g = scrambleLights(3, 3), moves = 0, done = false;
  const render = () => {
    grid.innerHTML = '';
    g.forEach((on, i) => {
      const b = el(`<button class="lo-cell ${on ? 'on' : ''}" aria-label="Light ${i + 1} ${on ? 'on' : 'off'}"></button>`);
      b.addEventListener('click', () => {
        if (done) return;
        g = pressLight(g, i); moves++; audio.sfx('rotate', { pitch: on ? 0.8 : 1.2 });
        msg.textContent = `Moves: ${moves}`;
        render();
        if (lightsSolved(g)) { done = true; solvedFx(p, msg, '✓ All lit up! Door open.'); }
      });
      grid.appendChild(b);
    });
  };
  render();
  return p.result;
}

function dialsPuzzle(root) {
  const p = panel(root, { title: 'Match the symbols', kicker: 'DOOR PUZZLE', escValue: false });
  let d = makeDials(3, 6), done = false;
  p.body.innerHTML = `<p class="cf-q small">Tap each dial until it matches the symbol above it.</p>
    <div class="dl-row target">${d.target.map((v) => `<span style="color:${COLORS[v]}">${SYMBOLS[v]}</span>`).join('')}</div>
    <div class="dl-row dials"></div><p class="cf-msg">&nbsp;</p>`;
  const row = p.body.querySelector('.dials'), msg = p.body.querySelector('.cf-msg');
  const render = () => {
    row.innerHTML = '';
    d.cur.forEach((v, i) => {
      const b = el(`<button class="dl ${v === d.target[i] ? 'ok' : ''}" style="color:${COLORS[v]}" aria-label="Dial ${i + 1}">${SYMBOLS[v]}</button>`);
      b.addEventListener('click', () => {
        if (done) return;
        d = turnDial(d, i); audio.sfx('rotate'); render();
        if (dialsSolved(d)) { done = true; solvedFx(p, msg, '✓ Click-click-click. Door open.'); }
      });
      row.appendChild(b);
    });
  };
  render();
  return p.result;
}

function wiresPuzzle(root) {
  const p = panel(root, { title: 'Reconnect the wires', kicker: 'DOOR PUZZLE', escValue: false });
  const n = 4, cols = shuffle(COLORS.slice(0, 6)).slice(0, n), right = shuffle(cols.slice());
  const linked = new Map(); let pickL = null, done = false;
  p.body.innerHTML = `<p class="cf-q small">Tap a wire on the left, then the same colour on the right.</p>
    <div class="wr"><div class="wr-col l"></div><svg class="wr-svg" viewBox="0 0 100 100" preserveAspectRatio="none"></svg><div class="wr-col r"></div></div><p class="cf-msg">&nbsp;</p>`;
  const L = p.body.querySelector('.wr-col.l'), R = p.body.querySelector('.wr-col.r'), svg = p.body.querySelector('.wr-svg'), msg = p.body.querySelector('.cf-msg');
  const render = () => {
    L.innerHTML = ''; R.innerHTML = ''; svg.innerHTML = '';
    cols.forEach((c, i) => {
      const b = el(`<button class="wr-end ${pickL === i ? 'sel' : ''} ${linked.has(i) ? 'done' : ''}" style="--c:${c}" aria-label="Left wire ${i + 1}"></button>`);
      b.addEventListener('click', () => { if (!linked.has(i) && !done) { pickL = i; audio.sfx('hover'); render(); } });
      L.appendChild(b);
    });
    right.forEach((c, j) => {
      const used = [...linked.values()].includes(j);
      const b = el(`<button class="wr-end ${used ? 'done' : ''}" style="--c:${c}" aria-label="Right wire ${j + 1}"></button>`);
      b.addEventListener('click', () => {
        if (pickL == null || used || done) return;
        if (cols[pickL] === c) {
          linked.set(pickL, j); pickL = null; audio.sfx('good'); render();
          if (linked.size === n) { done = true; solvedFx(p, msg, '✓ Power flowing. Door open.'); }
        } else { audio.sfx('zap'); msg.textContent = 'Bzzt! Wrong colour.'; pickL = null; render(); }
      });
      R.appendChild(b);
    });
    for (const [i, j] of linked) {
      const y1 = ((i + 0.5) / n) * 100, y2 = ((j + 0.5) / n) * 100;
      svg.insertAdjacentHTML('beforeend', `<path d="M0 ${y1} C50 ${y1} 50 ${y2} 100 ${y2}" stroke="${cols[i]}" stroke-width="3" fill="none" vector-effect="non-scaling-stroke"/>`);
    }
  };
  render();
  return p.result;
}

function riddlePuzzle(root) {
  const p = panel(root, { title: 'Bolt\'s riddle', kicker: 'DOOR PUZZLE', escValue: false });
  const r = pick(RIDDLES), order = shuffle(r.a.map((_, i) => i));
  p.body.innerHTML = `<p class="cf-q">${esc(r.q)}</p><div class="rd-opts"></div><p class="cf-msg">&nbsp;</p>`;
  const box = p.body.querySelector('.rd-opts'), msg = p.body.querySelector('.cf-msg');
  let done = false;
  order.forEach((k) => {
    const b = el(`<button class="menu-btn rd-opt">${esc(r.a[k])}</button>`);
    b.addEventListener('click', () => {
      if (done) return;
      if (k === r.ok) { done = true; b.classList.add('ok'); solvedFx(p, msg, '✓ Correct! Bolt is very proud.'); }
      else { b.disabled = true; b.classList.add('no'); audio.sfx('bad'); msg.textContent = 'Nope — try another!'; msg.className = 'cf-msg bad'; }
    });
    box.appendChild(b);
  });
  return p.result;
}

// ================================================================ arcade games
/** ctx: { cfg, photos: [src], best } → resolves { score } (or null when closed early) */
export function playGame(root, id, ctx) {
  const make = { catcher: starCatcher, match: photoMatch, whack: whackGlitch, simon: boltSays, quiz: memoryQuiz }[id];
  return make(root, ctx);
}

function scoreLine(p, text) {
  const m = p.body.querySelector('.cf-msg'); m.textContent = text; return m;
}
function endScreen(p, { title, score, best, unit = 'points' }) {
  const record = score > (best || 0);
  audio.sfx(record ? 'success' : 'good');
  const end = el(`<div class="gm-end"><h3>${esc(title)}</h3><b>${score} ${unit}</b><p>${record ? '🏆 New high score!' : `High score: ${best}`}</p>
    <div class="cf-row"><button class="menu-btn again">Play again</button><button class="menu-btn primary leave">Done</button></div></div>`);
  p.body.appendChild(end);
  end.querySelector('.leave').focus();
  return new Promise((r) => { end.querySelector('.again').onclick = () => r('again'); end.querySelector('.leave').onclick = () => r('done'); });
}

// ---- Star Catcher: move the basket, catch stars and hearts, dodge space junk
function starCatcher(root, ctx) {
  const p = panel(root, { title: 'Star Catcher', kicker: 'PIXEL ARCADE', cls: 'cf-game' });
  p.body.innerHTML = `<canvas class="gm-canvas" width="480" height="360"></canvas><p class="cf-msg">← → or drag to move · catch ★ and ♥ · dodge 🪨</p>`;
  const cv = p.body.querySelector('canvas'), g = cv.getContext('2d');
  const run = () => new Promise((resolve) => {
    let x = 240, t = 0, score = 0, lives = 3, items = [], spawn = 0, last = performance.now(), keys = {}, over = false;
    const kd = (e) => { keys[e.key] = true; }, ku = (e) => { keys[e.key] = false; };
    addEventListener('keydown', kd); addEventListener('keyup', ku);
    const move = (e) => { const r = cv.getBoundingClientRect(); x = ((e.clientX - r.left) / r.width) * 480; };
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerdown', move);
    const frame = (now) => {
      if (!cv.isConnected) { cleanup(); return resolve(null); }
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      if (keys.ArrowLeft || keys.a) x -= 360 * dt;
      if (keys.ArrowRight || keys.d) x += 360 * dt;
      x = Math.max(36, Math.min(444, x));
      spawn -= dt;
      const speed = 1 + t / 30;
      if (spawn <= 0) { spawn = Math.max(0.28, 0.75 - t / 90); const r = Math.random(); items.push({ x: 20 + Math.random() * 440, y: -10, k: r < 0.62 ? 'star' : r < 0.78 ? 'heart' : 'rock', v: (110 + Math.random() * 80) * speed, s: Math.random() * TAU }); }
      for (const it of items) { it.y += it.v * dt; it.s += dt * 3; }
      for (let i = items.length - 1; i >= 0; i--) {
        const it = items[i];
        if (it.y > 316 && it.y < 340 && Math.abs(it.x - x) < 40) {
          items.splice(i, 1);
          if (it.k === 'rock') { lives--; audio.sfx('hit'); } else { score += it.k === 'heart' ? 3 : 1; audio.sfx('pickup', { pitch: it.k === 'heart' ? 1.3 : 1 }); }
        } else if (it.y > 380) items.splice(i, 1);
      }
      // draw
      const bg = g.createLinearGradient(0, 0, 0, 360); bg.addColorStop(0, '#0b0620'); bg.addColorStop(1, '#1a0f33');
      g.fillStyle = bg; g.fillRect(0, 0, 480, 360);
      for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect((i * 97) % 480, (i * 53 + t * 20) % 360, 1.5, 1.5); }
      for (const it of items) {
        g.save(); g.translate(it.x, it.y);
        if (it.k === 'star') { g.rotate(it.s); g.fillStyle = '#ffd24a'; g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? 5 : 12, a = (k / 10) * TAU; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); }
        else if (it.k === 'heart') heart(g, 0, 0, 1.6, '#ff6fb5');
        else { g.rotate(it.s); g.fillStyle = '#7a6f8a'; g.beginPath(); g.moveTo(-12, -6); g.lineTo(-4, -13); g.lineTo(10, -9); g.lineTo(13, 4); g.lineTo(2, 12); g.lineTo(-11, 7); g.closePath(); g.fill(); }
        g.restore();
      }
      g.fillStyle = '#ff6fb5'; g.beginPath(); g.roundRect(x - 40, 326, 80, 14, 7); g.fill();
      g.fillStyle = '#fff'; g.font = '700 16px Orbitron, sans-serif'; g.textAlign = 'left'; g.fillText(`★ ${score}`, 12, 24);
      g.textAlign = 'right'; g.fillText('♥'.repeat(Math.max(0, lives)), 468, 24);
      const left = Math.max(0, 45 - t);
      g.textAlign = 'center'; g.fillText(Math.ceil(left) + 's', 240, 24);
      if (lives <= 0 || left <= 0) { over = true; cleanup(); return resolve(score); }
      requestAnimationFrame(frame);
    };
    const cleanup = () => { removeEventListener('keydown', kd); removeEventListener('keyup', ku); };
    requestAnimationFrame(frame);
  });
  return loop(p, run, ctx, 'Star Catcher', 'catcher');
}

async function loop(p, run, ctx, title, id, unit) {
  let best = ctx.best[id] || 0, top = 0;
  const closed = p.result.then(() => null);   // closing the panel ends the game at any moment
  while (true) {
    p.body.querySelector('.gm-end')?.remove();
    const score = await Promise.race([run(), closed]);
    if (score == null) return { score: top };
    top = Math.max(top, score);
    const again = await Promise.race([endScreen(p, { title, score, best, unit }), closed]);
    best = Math.max(best, score);
    if (again !== 'again') { p.close(); return { score: top }; }
  }
}

// ---- Photo Match: flip cards, find the pairs (made from her photos)
function photoMatch(root, ctx) {
  const p = panel(root, { title: 'Photo Match', kicker: 'STARLIGHT LOUNGE', cls: 'cf-game' });
  const run = () => new Promise((resolve) => {
    const pics = shuffle(ctx.photos.slice()).slice(0, 6);
    while (pics.length < 6) pics.push(null);
    const cards = shuffle([...pics.keys(), ...pics.keys()]);
    p.body.innerHTML = `<div class="pm-grid"></div><p class="cf-msg">Find all 6 pairs · moves: 0</p>`;
    const grid = p.body.querySelector('.pm-grid'), start = performance.now();
    let open = [], found = new Set(), moves = 0, lock = false;
    cards.forEach((k, i) => {
      const c = el(`<button class="pm-card" aria-label="Card ${i + 1}"><span class="pm-back">♥</span><span class="pm-front">${pics[k] ? `<img src="${esc(pics[k])}" alt="">` : `<b style="color:${COLORS[k]}">${SYMBOLS[k]}</b>`}</span></button>`);
      c.addEventListener('click', async () => {
        if (lock || found.has(k) || open.includes(i)) return;
        c.classList.add('flip'); audio.sfx('hover'); open.push(i);
        if (open.length < 2) return;
        moves++; lock = true;
        const [a, b] = open;
        if (cards[a] === cards[b]) { found.add(cards[a]); audio.sfx('good'); grid.children[a].classList.add('got'); grid.children[b].classList.add('got'); }
        else { await wait(750); grid.children[a].classList.remove('flip'); grid.children[b].classList.remove('flip'); }
        open = []; lock = false;
        scoreLine(p, `Find all 6 pairs · moves: ${moves}`);
        if (found.size === 6) { const sec = (performance.now() - start) / 1000; await wait(500); resolve(Math.max(10, Math.round(1000 - moves * 25 - sec * 4))); }
      });
      grid.appendChild(c);
    });
  });
  return loop(p, run, ctx, 'Photo Match', 'match');
}

// ---- Whack-a-Glitch: tap the glitches, never tap Bolt
function whackGlitch(root, ctx) {
  const p = panel(root, { title: 'Whack-a-Glitch', kicker: 'BUBBLE BAY', cls: 'cf-game' });
  const run = () => new Promise((resolve) => {
    p.body.innerHTML = `<div class="wg-grid">${Array.from({ length: 9 }, (_, i) => `<button class="wg-hole" data-i="${i}" aria-label="Hole ${i + 1}"><span></span></button>`).join('')}</div><p class="cf-msg">Tap the 👾 glitches · don't bonk 🤖 Bolt! · 30s</p>`;
    const holes = [...p.body.querySelectorAll('.wg-hole')];
    let score = 0, t0 = performance.now(), timer = null, alive = true;
    const pop = () => {
      if (!alive || !p.node.isConnected) return;
      const left = 30 - (performance.now() - t0) / 1000;
      if (left <= 0) { alive = false; return resolve(score); }
      const free = holes.filter((h) => !h.dataset.k);
      if (free.length) {
        const h = pick(free), k = Math.random() < 0.22 ? 'bolt' : Math.random() < 0.12 ? 'gold' : 'glitch';
        h.dataset.k = k; h.querySelector('span').textContent = k === 'bolt' ? '🤖' : k === 'gold' ? '⭐' : '👾';
        h.classList.add('up');
        const stay = Math.max(520, 1100 - (30 - left) * 18);
        setTimeout(() => { if (h.dataset.k === k) { delete h.dataset.k; h.classList.remove('up'); } }, stay);
      }
      scoreLine(p, `Score ${score} · ${Math.ceil(left)}s`);
      timer = setTimeout(pop, Math.max(260, 620 - (30 - left) * 10));
    };
    holes.forEach((h) => h.addEventListener('pointerdown', () => {
      const k = h.dataset.k; if (!k) return;
      delete h.dataset.k; h.classList.remove('up');
      if (k === 'bolt') { score = Math.max(0, score - 3); audio.sfx('boltSad'); h.classList.add('ouch'); setTimeout(() => h.classList.remove('ouch'), 300); }
      else { score += k === 'gold' ? 5 : 1; audio.sfx('zap', { pitch: 1.4 }); }
    }));
    pop();
  });
  return loop(p, run, ctx, 'Whack-a-Glitch', 'whack');
}

// ---- Bolt Says: repeat the growing light-and-sound sequence
function boltSays(root, ctx) {
  const p = panel(root, { title: 'Bolt Says', kicker: 'MUSIC DECK', cls: 'cf-game' });
  const NOTES = [60, 64, 67, 72];
  const run = () => new Promise((resolve) => {
    p.body.innerHTML = `<div class="bs-pads">${NOTES.map((_, i) => `<button class="bs-pad" style="--c:${COLORS[i]}" data-i="${i}" aria-label="Pad ${i + 1}"></button>`).join('')}</div><p class="cf-msg">Watch Bolt, then repeat. Round 1</p>`;
    const pads = [...p.body.querySelectorAll('.bs-pad')];
    const seq = []; let input = 0, listening = false;
    const flash = async (i, ms = 380) => { pads[i].classList.add('lit'); audio.sfx('note', { midi: NOTES[i] }); await wait(ms); pads[i].classList.remove('lit'); };
    const round = async () => {
      seq.push(Math.floor(Math.random() * 4)); input = 0; listening = false;
      scoreLine(p, `Watch… Round ${seq.length}`);
      await wait(600);
      for (const i of seq) { if (!p.node.isConnected) return; await flash(i, Math.max(220, 420 - seq.length * 12)); await wait(120); }
      scoreLine(p, `Your turn! Round ${seq.length}`); listening = true;
    };
    pads.forEach((b, i) => b.addEventListener('pointerdown', async () => {
      if (!listening) return;
      flash(i, 220);
      if (seq[input] !== i) { listening = false; audio.sfx('fail'); scoreLine(p, 'Oops! Bolt forgives you.'); await wait(700); return resolve(seq.length - 1); }
      if (++input === seq.length) { listening = false; await wait(350); round(); }
    }));
    round();
  });
  return loop(p, run, ctx, 'Bolt Says', 'simon', 'rounds');
}

// ---- Memory Quiz: which memory is this photo from?
function memoryQuiz(root, ctx) {
  const p = panel(root, { title: 'Memory Quiz', kicker: 'PIXEL ARCADE', cls: 'cf-game' });
  const mems = ctx.cfg.memories.map((m, i) => ({ ...m, i })).filter((m) => m.photos.length);
  const ROUNDS = Math.min(6, mems.length);
  const run = () => new Promise((resolve) => {
    const order = shuffle(mems.slice()).slice(0, ROUNDS);
    let r = 0, score = 0;
    const next = () => {
      if (!p.node.isConnected) return;
      if (r >= ROUNDS) return resolve(score);
      const m = order[r], opts = shuffle([m, ...shuffle(mems.filter((x) => x.i !== m.i)).slice(0, 3)]);
      p.body.innerHTML = `<div class="qz-photo"><img src="${esc(pick(m.photos))}" alt=""></div>
        <p class="cf-q small">Which memory is this? (${r + 1}/${ROUNDS})</p><div class="rd-opts"></div><p class="cf-msg">Score: ${score}</p>`;
      const box = p.body.querySelector('.rd-opts');
      let answered = false;
      opts.forEach((o) => {
        const b = el(`<button class="menu-btn rd-opt">${esc(o.title)}</button>`);
        b.addEventListener('click', async () => {
          if (answered) return; answered = true;
          if (o.i === m.i) { score += 100; b.classList.add('ok'); audio.sfx('good'); scoreLine(p, `✓ Yes! Score: ${score}`); }
          else { b.classList.add('no'); audio.sfx('bad'); [...box.children].find((x) => x.textContent === m.title)?.classList.add('ok'); scoreLine(p, `It was "${m.title}". Score: ${score}`); }
          await wait(1100); r++; next();
        });
        box.appendChild(b);
      });
    };
    next();
  });
  return loop(p, run, ctx, 'Memory Quiz', 'quiz');
}
