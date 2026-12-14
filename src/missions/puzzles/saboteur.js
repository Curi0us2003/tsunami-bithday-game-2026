// LEVEL 6 — "The Saboteur Protocol": one maintenance bot is sabotaging the ship.
// Evidence is collected around the ship; this console is the case file where Luna
// weighs it and makes the accusation. Logic lives in ./saboteur.logic.js.
import './saboteur.css';
import { PARAMS, prepare, sabHint, readCase, ROOM_NAMES, ROOM_THE, LOCO_LABEL, RES, ACCESS } from './saboteur.logic.js';

export const id = 'saboteur';
export { PARAMS, prepare };

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

function botSvg(s) {
  const col = RES[s.residue]?.color || '#36e2ff';
  const base = {
    wheels: '<circle cx="14" cy="43" r="5"/><circle cx="34" cy="43" r="5"/>',
    treads: '<rect x="7" y="38" width="34" height="9" rx="4.5"/><circle cx="12" cy="42.5" r="2"/><circle cx="24" cy="42.5" r="2"/><circle cx="36" cy="42.5" r="2"/>',
    hover: '<ellipse cx="24" cy="43" rx="15" ry="3" class="sb-hoverglow"/><ellipse cx="24" cy="46.5" rx="9" ry="1.6" class="sb-hoverglow"/>',
    legs: '<path d="M17 36 L13 47 M31 36 L35 47 M10 47 h7 M31 47 h7"/>',
  }[s.loco];
  return `<svg class="sb-bot" viewBox="0 0 48 50" aria-hidden="true">
    <line x1="24" y1="3" x2="24" y2="9"/><circle cx="24" cy="3" r="2" fill="${col}" stroke="none"/>
    <rect x="10" y="9" width="28" height="17" rx="3"/>
    <rect x="15" y="14" width="18" height="6" rx="3" fill="${col}" stroke="none" class="sb-visor"/>
    <rect x="14" y="27" width="20" height="10" rx="2"/>
    <g>${base}</g></svg>`;
}

export function mount(root, ctx) {
  ctx.setSize('wide');
  const st = readCase(ctx.data, () => prepare(ctx.difficulty, ctx.rng.fork(11), ctx.variant));
  const p = st.prepared;
  const P = PARAMS[ctx.difficulty] || PARAMS[p.difficulty] || PARAMS.hard;
  let attemptsLeft = P.attempts;
  let selected = null;
  let armed = false, armTimer = 0;
  let done = false;
  const marks = new Map(); // id -> 'cleared' | 'suspect'
  const verified = new Set(); // wrongly accused -> verified innocent
  const flagged = new Set(); // evidence ids flagged unreliable by the player
  const hinted = new Set();

  const wrap = document.createElement('div');
  wrap.className = 'pz-saboteur';
  wrap.innerHTML = `
    <section class="sb-frame sb-brief">
      <header class="sb-h"><span>CASE FILE // INCIDENT ${String(p.window.start).padStart(4, '0')}</span><b>${esc(p.windowText)}</b></header>
      <p class="sb-incident">Between <b>${esc(p.windowText)}</b> someone tampered with the <b class="sb-hot">${esc(p.system)}</b> in <b>${esc(ROOM_THE(p.room))}</b>. One of the ship's maintenance bots is responsible.</p>
      <div class="sb-rules-h">RULES OF EVIDENCE</div>
      <ol class="sb-rules">${p.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ol>
    </section>
    <div class="sb-layout">
      <section class="sb-frame sb-suspects" aria-label="Suspects">
        <header class="sb-h"><span>SUSPECTS</span><b>${ctx.isTouch ? "TAP A BOT TO SELECT" : `KEYS 1–${p.suspects.length} · C CLEAR · S SUSPECT`}</b></header>
        <div class="sb-cards"></div>
      </section>
      <section class="sb-frame sb-evidence" aria-label="Evidence">
        <header class="sb-h"><span>EVIDENCE LOCKER</span><b class="sb-evcount"></b></header>
        <ol class="sb-evlist"></ol>
      </section>
    </div>
    <section class="sb-frame sb-accuse">
      <div class="sb-accuse-who" aria-live="polite"></div>
      <div class="sb-att"></div>
      <button class="mp-btn mp-warn sb-accuse-btn">ACCUSE</button>
    </section>`;
  root.appendChild(wrap);
  const $ = (s) => wrap.querySelector(s);

  // ---------- suspects
  function renderCards() {
    $('.sb-cards').innerHTML = p.suspects.map((s, i) => {
      const m = verified.has(s.id) ? 'cleared' : marks.get(s.id) || '';
      return `<article class="sb-card ${m}${selected === s.id ? ' sel' : ''}${verified.has(s.id) ? ' verified' : ''}" data-id="${s.id}">
        <button class="sb-pick" data-act="pick" aria-pressed="${selected === s.id}" aria-label="Select ${esc(s.name)} (key ${i + 1})">
          <span class="sb-key">${i + 1}</span>${botSvg(s)}
          <span class="sb-name">${esc(s.name)}</span>
          <span class="sb-quirk">${esc(s.quirk)}</span>
        </button>
        <dl class="sb-traits">
          <dt>MOVES</dt><dd>${LOCO_LABEL[s.loco]}</dd>
          <dt>RESIDUE</dt><dd><i class="sb-sw" style="--sw:${RES[s.residue].color}"></i>${esc(RES[s.residue].label)}</dd>
          <dt>CLEARANCE</dt><dd class="sb-acc a${s.access}">${ACCESS[s.access]}</dd>
          <dt>CLAIMS</dt><dd>“I was in ${esc(ROOM_NAMES[s.claim])}”</dd>
        </dl>
        ${verified.has(s.id) ? '<div class="sb-stamp">ALIBI VERIFIED</div>' : `<div class="sb-marks">
          <button data-act="cleared" class="sb-mk${m === 'cleared' ? ' on' : ''}" aria-pressed="${m === 'cleared'}">CLEAR</button>
          <button data-act="suspect" class="sb-mk sus${m === 'suspect' ? ' on' : ''}" aria-pressed="${m === 'suspect'}">SUSPECT</button>
        </div>`}
      </article>`;
    }).join('');
  }
  $('.sb-cards').addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]'); if (!b || done) return;
    const idd = b.closest('.sb-card').dataset.id;
    if (b.dataset.act === 'pick') select(idd);
    else mark(idd, b.dataset.act);
  });
  function select(idd) {
    if (verified.has(idd)) { ctx.sfx('locked'); return; }
    selected = selected === idd ? null : idd;
    disarm();
    ctx.sfx('click');
    renderCards(); renderAccuse();
    wrap.querySelector(`.sb-card[data-id="${idd}"] .sb-pick`)?.focus();
  }
  function mark(idd, kind) {
    if (verified.has(idd)) return;
    marks.get(idd) === kind ? marks.delete(idd) : marks.set(idd, kind);
    ctx.sfx(kind === 'cleared' ? 'type' : 'click');
    renderCards();
    const left = p.suspects.filter((s) => !verified.has(s.id) && marks.get(s.id) !== 'cleared');
    if (left.length === 1 && !selected) { selected = left[0].id; renderCards(); renderAccuse(); }
  }

  // ---------- evidence
  function renderEvidence() {
    $('.sb-evcount').textContent = `${st.have.length}/${p.evidence.length} COLLECTED`;
    $('.sb-evlist').innerHTML = p.evidence.map((e, i) => {
      if (!st.isHave(e)) {
        return `<li class="sb-ev missing"><div class="sb-evhead"><span class="sb-evn">E${i + 1}</span><span class="sb-room">${esc(ROOM_NAMES[e.room])}</span></div>
          <div class="sb-evtext">UNCOLLECTED — search the ship. Last trace: <b>${esc(ROOM_NAMES[e.room])}</b>.</div></li>`;
      }
      const fl = flagged.has(e.id);
      return `<li class="sb-ev${fl ? ' flagged' : ''}${e.meta ? ' meta' : ''}" data-id="${e.id}">
        <div class="sb-evhead"><span class="sb-evn">E${i + 1}</span><span class="sb-time">${esc(e.time)}</span><span class="sb-src">${esc(e.source)}</span><span class="sb-room">${esc(ROOM_NAMES[e.room])}</span></div>
        <div class="sb-evtitle">${esc(e.title)}</div>
        <div class="sb-evtext">${esc(e.text)}</div>
        <button class="sb-flag${fl ? ' on' : ''}" data-flag="${e.id}" aria-pressed="${fl}">${fl ? '✕ MARKED UNRELIABLE' : 'MARK UNRELIABLE'}</button>
      </li>`;
    }).join('');
  }
  $('.sb-evlist').addEventListener('click', (e) => {
    const b = e.target.closest('[data-flag]'); if (!b || done) return;
    const idd = b.dataset.flag;
    flagged.has(idd) ? flagged.delete(idd) : flagged.add(idd);
    ctx.sfx('click'); renderEvidence();
    wrap.querySelector(`[data-flag="${idd}"]`)?.focus();
  });

  // ---------- accusation
  function renderAccuse() {
    const s = p.suspects.find((x) => x.id === selected);
    $('.sb-accuse-who').innerHTML = s
      ? `<span class="sb-lbl">ACCUSE</span> <b>${esc(s.name)}</b>${armed ? ' <span class="sb-confirm">— PRESS AGAIN TO CONFIRM</span>' : ''}`
      : '<span class="sb-lbl">SELECT A SUSPECT TO ACCUSE</span>';
    $('.sb-att').innerHTML = Array.from({ length: P.attempts }, (_, i) => `<i class="${i < attemptsLeft ? 'on' : ''}"></i>`).join('') + `<span>${attemptsLeft} ACCUSATION${attemptsLeft === 1 ? '' : 'S'} LEFT</span>`;
    const btn = $('.sb-accuse-btn');
    btn.disabled = !s || done;
    btn.textContent = armed ? 'CONFIRM' : 'ACCUSE';
    btn.classList.toggle('armed', armed);
  }
  function disarm() { armed = false; clearTimeout(armTimer); }
  function accuse() {
    if (done || !selected) return;
    if (!armed) {
      armed = true; ctx.sfx('scan'); renderAccuse();
      clearTimeout(armTimer); armTimer = setTimeout(() => { armed = false; renderAccuse(); }, 4000);
      return;
    }
    disarm();
    const s = p.suspects.find((x) => x.id === selected);
    if (s.id === p.culprit) {
      done = true;
      ctx.sfx('unlock');
      wrap.classList.add('solved');
      wrap.querySelector(`.sb-card[data-id="${s.id}"]`)?.classList.add('caught');
      $('.sb-accuse-who').innerHTML = `<b class="sb-caught">${esc(s.name.toUpperCase())} — CAUGHT RED-HANDED</b>`;
      ctx.setStatus(`${s.name} was the saboteur. The ship's systems are safe again.`);
      ctx.complete({
        message: `${s.name} was the saboteur — case closed`,
        bonus: {
          firstTry: { label: 'Right bot on the first accusation', achieved: attemptsLeft === P.attempts },
          noTraps: { label: 'Spotted the unreliable evidence', achieved: p.evidence.filter((e) => !e.reliable).every((e) => flagged.has(e.id)) },
        },
      });
      return;
    }
    attemptsLeft--;
    verified.add(s.id); marks.set(s.id, 'cleared'); selected = null;
    ctx.mistake();
    ctx.damage(P.damage);
    ctx.timer.add(-P.penalty);
    ctx.sfx('bad');
    wrap.classList.remove('shake'); void wrap.offsetWidth; wrap.classList.add('shake');
    renderCards(); renderAccuse();
    if (attemptsLeft <= 0) {
      done = true;
      ctx.sfx('alarm');
      ctx.fail(`Wrong bot — ${s.name} was innocent and the real saboteur slipped away`);
      return;
    }
    ctx.setStatus(`${s.name}'s logs check out — innocent. −${P.penalty}s. ${attemptsLeft} accusation${attemptsLeft === 1 ? '' : 's'} left.`);
  }
  $('.sb-accuse-btn').addEventListener('click', accuse);

  renderCards(); renderEvidence(); renderAccuse();
  const missing = p.evidence.length - st.have.length;
  ctx.setStatus(missing
    ? `${missing} evidence item${missing === 1 ? '' : 's'} still uncollected — accuse now or keep searching the ship.`
    : 'All evidence collected. Apply the rules of evidence, then accuse the saboteur.');
  ctx.timer.start(P.time, () => { done = true; ctx.sfx('alarm'); ctx.fail('The investigation ran out of time — the saboteur slipped away'); });

  return {
    destroy() { clearTimeout(armTimer); wrap.remove(); },
    hint() {
      if (done) return null;
      const cleared = new Set([...verified, ...[...marks].filter(([, v]) => v === 'cleared').map(([k]) => k)]);
      const h = sabHint(p, st.have.map((e) => e.id), { cleared, hinted });
      hinted.add(h.key);
      const evId = /^sb-\d+/.exec(h.key)?.[0];
      const el = evId && wrap.querySelector(`.sb-ev[data-id="${evId}"]`);
      if (el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); el.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }); }
      return h.text;
    },
    onKey(e) {
      if (done) return;
      const onButton = e.target instanceof HTMLElement && e.target.closest('button');
      const n = parseInt(e.key, 10);
      if (n >= 1 && n <= p.suspects.length) { select(p.suspects[n - 1].id); e.preventDefault(); return; }
      const k = e.key.toLowerCase();
      if (k === 'c' && selected) { mark(selected, 'cleared'); e.preventDefault(); }
      else if (k === 's' && selected) { mark(selected, 'suspect'); e.preventDefault(); }
      else if (e.key === 'Enter' && !onButton && selected) { accuse(); e.preventDefault(); }
    },
    debugSolve() {
      const card = wrap.querySelector(`.sb-card[data-id="${p.culprit}"]`);
      if (selected !== p.culprit) card.querySelector('[data-act="pick"]').click();
      $('.sb-accuse-btn').click();
      $('.sb-accuse-btn').click();
    },
  };
}
