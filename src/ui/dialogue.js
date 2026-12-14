// Story dialogue box (bottom of screen) + toasts + room banner.
import { el, esc, portrait, typewriter } from './dom.js';
import { audio } from '../core/audio.js';

const MOOD = { bolt: 'normal', boltHappy: 'happy', boltSad: 'sad', boltThink: 'think', boltWorried: 'worried', boltSurprised: 'surprised', boltLove: 'love', luna: 'normal', lunaHappy: 'happy', lunaLove: 'love' };

export class Dialogue {
  constructor(root, names) {
    this.root = root;
    this.names = names;
    this.box = null;
    this.queue = [];
    this.active = false;
  }

  /** lines: [[speakerMood, text], ...]. Resolves when all lines are read. */
  play(lines) {
    return new Promise((resolve) => {
      this.queue = lines.slice();
      this.resolve = resolve;
      this.active = true;
      this._next();
    });
  }

  _next() {
    if (!this.queue.length) { this._close(); return; }
    const [who, text] = this.queue.shift();
    const isLuna = who.startsWith('luna');
    const mood = MOOD[who] || 'normal';
    if (!this.box) {
      this.box = el(`<div class="dlg" role="dialog" aria-live="polite">
        <canvas class="dlg-face" width="76" height="76"></canvas>
        <div class="dlg-main"><div class="dlg-name"></div><p class="dlg-text"></p></div>
        <button class="dlg-next" aria-label="Continue">▶</button></div>`);
      this.root.appendChild(this.box);
      this.box.addEventListener('click', () => this.advance());
    }
    this.stopFace?.();
    const face = this.box.querySelector('.dlg-face');
    this.stopFace = portrait(face, isLuna ? 'luna' : 'bolt', { mood, scale: isLuna ? 1.6 : 1.25, shadow: false, color: this.names.accent });
    this.box.querySelector('.dlg-name').textContent = isLuna ? this.names.player : this.names.companion;
    this.box.classList.toggle('luna', isLuna);
    audio.sfx(isLuna ? 'luna' : mood === 'sad' || mood === 'worried' ? 'boltSad' : 'bolt');
    this.tw = typewriter(this.box.querySelector('.dlg-text'), text, 52, () => audio.sfx('type'));
  }

  advance() {
    if (!this.active) return;
    if (this.tw && !this.tw.done) { this.tw.skip(); return; }
    audio.sfx('click');
    this._next();
  }

  _close() {
    this.stopFace?.();
    this.box?.remove(); this.box = null;
    this.active = false;
    const r = this.resolve; this.resolve = null; r?.();
  }
}

export function toast(root, html, kind = '') {
  let wrap = root.querySelector('.toasts');
  if (!wrap) { wrap = el('<div class="toasts" aria-live="polite"></div>'); root.appendChild(wrap); }
  const t = el(`<div class="toast ${kind}">${html}</div>`);
  wrap.appendChild(t);
  setTimeout(() => t.classList.add('out'), 3200);
  setTimeout(() => t.remove(), 3700);
}

export function roomBanner(root, name) {
  root.querySelector('.room-banner')?.remove();
  const b = el(`<div class="room-banner"><span>ENTERING</span><b>${esc(name)}</b></div>`);
  root.appendChild(b);
  setTimeout(() => b.remove(), 2600);
}
