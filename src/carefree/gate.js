// The lock on the Carefree Ship: a 4x4 photo puzzle made from one of "our favourite" photos,
// required every visit. (An optional date question can be switched on with carefree.askDate.)
import { el, esc, wait } from '../ui/dom.js';
import { audio } from '../core/audio.js';
import { panel } from './panel.js';
import { checkDate, shuffledTiles, swapTiles, tilesSolved } from './logic.js';

const WRONG = ['Hmm, that\'s not it. Think harder, Psyduck!', 'Nope! Close? Maybe? I can\'t say.', 'Bzzt. My heart-drive says no.', 'Not quite. Want the hint?'];

/** Resolves true when both steps are passed, false if she backs out. */
export async function carefreeGate(root, cfg) {
  if (cfg.carefree.askDate) {   // off by default: the photo puzzle is the only lock
    const ok = await dateStep(root, cfg.carefree);
    if (!ok) return false;
  }
  return puzzleStep(root, cfg);
}

function dateStep(root, cf) {
  const p = panel(root, { title: 'Two-step verification', kicker: 'THE CAREFREE SHIP · STEP 1 OF 2', cls: 'cf-gate', escValue: false });
  p.body.innerHTML = `
    <p class="cf-q">${esc(cf.question)}</p>
    <div class="cf-date" role="group" aria-label="Date">
      <label><input inputmode="numeric" maxlength="2" placeholder="DD" aria-label="Day" autocomplete="off"><small>DAY</small></label><b>/</b>
      <label><input inputmode="numeric" maxlength="2" placeholder="MM" aria-label="Month" autocomplete="off"><small>MONTH</small></label><b>/</b>
      <label><input inputmode="numeric" maxlength="4" placeholder="YYYY" aria-label="Year" autocomplete="off" class="yr"><small>YEAR</small></label>
    </div>
    <p class="cf-hint" hidden>💡 ${esc(cf.hint)}</p>
    <p class="cf-msg" aria-live="polite"></p>
    <div class="cf-row">
      <button class="menu-btn cf-hint-btn">Hint</button>
      <button class="menu-btn primary cf-go">Unlock ▸</button>
    </div>`;
  const ins = [...p.body.querySelectorAll('input')];
  const msg = p.body.querySelector('.cf-msg');
  let tries = 0;
  ins.forEach((inp, i) => {
    inp.addEventListener('input', () => {
      inp.value = inp.value.replace(/\D/g, '');
      if (inp.value.length >= inp.maxLength && ins[i + 1]) ins[i + 1].focus();
      audio.sfx('type');
    });
    inp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') submit();
      if (e.key === 'Backspace' && !inp.value && ins[i - 1]) ins[i - 1].focus();
    });
  });
  const hint = p.body.querySelector('.cf-hint');
  p.body.querySelector('.cf-hint-btn').addEventListener('click', () => { hint.hidden = false; audio.sfx('scan'); });
  const submit = () => {
    const [d, m, y] = ins.map((x) => x.value);
    if (!d || !m || !y) { msg.textContent = 'Fill in the day, month and year.'; msg.className = 'cf-msg warn'; return; }
    if (checkDate(d, m, y, cf.answer)) {
      audio.sfx('unlock');
      msg.textContent = '✓ Correct. Of course you remembered.';
      msg.className = 'cf-msg ok';
      p.node.querySelector('.cf-panel').classList.add('granted');
      setTimeout(() => p.close(true), 900);
    } else {
      tries++;
      audio.sfx('bad');
      msg.textContent = WRONG[(tries - 1) % WRONG.length];
      msg.className = 'cf-msg bad';
      const box = p.body.querySelector('.cf-date');
      box.classList.remove('shake'); void box.offsetWidth; box.classList.add('shake');
      if (tries >= 2) hint.hidden = false;
    }
  };
  p.body.querySelector('.cf-go').addEventListener('click', submit);
  setTimeout(() => ins[0].focus(), 300);
  return p.result;
}

function loadImage(src) {
  return new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });
}

async function puzzleStep(root, cfg) {
  const favs = (cfg.ourFavourites || []).map((f) => f.src);
  const fallback = cfg.memories.flatMap((m) => m.photos);
  const list = favs.length ? favs : fallback;
  // a random photo that actually loads
  let img = null, src = '';
  for (const s of [...list].sort(() => Math.random() - 0.5)) { img = await loadImage(s); if (img) { src = s; break; } }
  if (!img) return true; // no photos at all → don't lock her out

  const p = panel(root, { title: 'Put us back together', kicker: cfg.carefree.askDate ? 'THE CAREFREE SHIP · STEP 2 OF 2' : 'THE CAREFREE SHIP · PHOTO LOCK', cls: 'cf-gate cf-jig', escValue: false });
  const maxW = Math.min(460, innerWidth - 64), maxH = Math.min(460, innerHeight * 0.56);
  const ratio = img.naturalWidth / img.naturalHeight;
  let W = maxW, H = W / ratio;
  if (H > maxH) { H = maxH; W = H * ratio; }
  W = Math.floor(W / 4) * 4; H = Math.floor(H / 4) * 4;
  const tw = W / 4, th = H / 4;
  p.body.innerHTML = `
    <p class="cf-q small">One of our favourite photos got scrambled. Tap two pieces to swap them.</p>
    <div class="jig" style="width:${W}px;height:${H}px"><div class="jig-peek" style="background-image:url('${src}')"></div></div>
    <p class="cf-msg" aria-live="polite">Moves: 0</p>
    <div class="cf-row"><button class="menu-btn cf-peek">Peek (2s)</button><button class="menu-btn cf-reshuffle">Reshuffle</button></div>`;
  const board = p.body.querySelector('.jig'), msg = p.body.querySelector('.cf-msg');
  let tiles = shuffledTiles(16), sel = -1, moves = 0, solved = false;
  const render = () => {
    board.querySelectorAll('.jig-t').forEach((n) => n.remove());
    tiles.forEach((v, i) => {
      const b = el(`<button class="jig-t ${v === i ? 'ok' : ''} ${sel === i ? 'sel' : ''}" aria-label="Piece ${i + 1}"></button>`);
      b.style.cssText = `left:${(i % 4) * tw}px;top:${Math.floor(i / 4) * th}px;width:${tw}px;height:${th}px;background-image:url('${src}');background-size:${W}px ${H}px;background-position:-${(v % 4) * tw}px -${Math.floor(v / 4) * th}px`;
      b.addEventListener('click', () => tap(i));
      board.appendChild(b);
    });
  };
  const tap = async (i) => {
    if (solved) return;
    if (sel < 0) { sel = i; audio.sfx('hover'); render(); return; }
    if (sel === i) { sel = -1; render(); return; }
    tiles = swapTiles(tiles, sel, i); sel = -1; moves++;
    audio.sfx(tiles[i] === i ? 'good' : 'click');
    msg.textContent = `Moves: ${moves}`;
    render();
    if (tilesSolved(tiles)) {
      solved = true;
      board.classList.add('done');
      audio.sfx('success');
      msg.textContent = `✓ ACCESS GRANTED — ${moves} moves. Welcome aboard!`;
      msg.className = 'cf-msg ok';
      await wait(1800);
      p.close(true);
    }
  };
  p.body.querySelector('.cf-peek').addEventListener('click', () => { board.classList.add('peek'); audio.sfx('scan'); setTimeout(() => board.classList.remove('peek'), 2000); });
  p.body.querySelector('.cf-reshuffle').addEventListener('click', () => { tiles = shuffledTiles(16); sel = -1; render(); audio.sfx('whoosh'); });
  render();
  return p.result;
}
