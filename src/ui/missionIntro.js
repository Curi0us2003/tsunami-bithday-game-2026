// Cinematic mission title card: code, animated name, location, briefing, objectives.
import { el, esc } from './dom.js';
import { audio } from '../core/audio.js';
import { fill, missionCode } from '../levels.js';

export function missionIntro(root, level, cfg, difficulty) {
  return new Promise((res) => {
    let k = 0;
    const name = level.name.toUpperCase().split(' ').map((w) => `<span class="mw">${[...w].map((ch) => `<span style="--i:${k++}">${esc(ch)}</span>`).join('')}</span>`).join(' ');
    const n = el(`<div class="mission-intro" role="dialog" aria-modal="true" aria-label="${esc(level.name)}">
      <div class="mi-box">
        <div class="mi-code">${missionCode(level.index)}</div>
        <div class="mi-line"></div>
        <h2 class="mi-name">${name}</h2>
        <div class="mi-loc">${esc(level.location.toUpperCase())}</div>
        <p class="mi-brief">${esc(fill(level.briefing, cfg))}</p>
        <ul class="mi-obj">${level.objectives.map((o) => `<li>${esc(fill(o, cfg))}</li>`).join('')}</ul>
        <button class="menu-btn primary mi-go">${level.index === 0 ? 'Wake up' : 'Begin mission'}</button>
        <div class="mi-diff">DIFFICULTY · ${esc(difficulty.toUpperCase())}</div>
      </div>
    </div>`);
    root.appendChild(n);
    requestAnimationFrame(() => n.classList.add('in'));
    audio.sfx('scan');
    setTimeout(() => audio.sfx('start'), 500);
    const go = () => {
      removeEventListener('keydown', key, true);
      audio.sfx('click');
      n.classList.add('out');
      setTimeout(() => n.remove(), 400);
      res();
    };
    const key = (e) => { if (e.key === 'Enter' || e.key === ' ' || e.key === 'e' || e.key === 'E') { e.preventDefault(); e.stopImmediatePropagation(); go(); } };
    addEventListener('keydown', key, true);
    const b = n.querySelector('.mi-go');
    b.addEventListener('click', go);
    setTimeout(() => b.focus(), 400);
  });
}
