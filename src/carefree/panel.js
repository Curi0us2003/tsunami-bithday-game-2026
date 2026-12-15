// A shared overlay panel for the Carefree Ship (gate, door puzzles, mini-games).
import { el, esc } from '../ui/dom.js';
import { audio } from '../core/audio.js';

/** Returns { node, body, close(result), result: Promise }. Esc closes with `escValue`. */
export function panel(root, { title, kicker = '', cls = '', escValue = null, closable = true } = {}) {
  let resolve;
  const result = new Promise((r) => (resolve = r));
  const node = el(`<div class="cf-overlay ${cls}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
    <section class="cf-panel">
      <header class="cf-head">${kicker ? `<span>${esc(kicker)}</span>` : ''}<h2>${esc(title)}</h2>
        ${closable ? '<button class="cf-x" aria-label="Close">✕</button>' : ''}</header>
      <div class="cf-body"></div>
    </section>
  </div>`);
  root.appendChild(node);
  requestAnimationFrame(() => node.classList.add('in'));
  let done = false;
  const close = (v) => {
    if (done) return; done = true;
    removeEventListener('keydown', key, true);
    node.classList.remove('in'); node.classList.add('out');
    setTimeout(() => node.remove(), 260);
    resolve(v);
  };
  const key = (e) => {
    if (document.querySelector('.viewer')) return;
    if (e.key === 'Escape' && closable) { e.preventDefault(); e.stopImmediatePropagation(); audio.sfx('click'); close(escValue); }
  };
  addEventListener('keydown', key, true);
  node.querySelector('.cf-x')?.addEventListener('click', () => { audio.sfx('click'); close(escValue); });
  return { node, body: node.querySelector('.cf-body'), close, result };
}
