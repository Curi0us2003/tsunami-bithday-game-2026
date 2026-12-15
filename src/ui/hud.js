import { el, esc, portrait } from './dom.js';

const fmt = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export class Hud {
  constructor(root, game) {
    this.game = game;
    this.node = el(`<div class="hud hidden">
      <section class="hud-tl">
        <div class="hud-char">
          <canvas class="hud-face" width="58" height="58"></canvas>
          <div class="hud-who"><b class="hud-name"></b><span class="hud-role">UNIT · EXPLORER</span></div>
        </div>
        <div class="hud-mission">
          <div class="hud-lv"></div>
          <div class="hud-obj"></div>
          <div class="hud-sub"></div>
          <div class="hud-prog" title="Mission progress"><i></i></div>
        </div>
      </section>
      <section class="hud-tr">
        <canvas class="hud-mini" width="180" height="118" aria-label="Minimap"></canvas>
        <div class="hud-loc"><span class="hud-room">—</span><span class="hud-diff"></span></div>
        <button class="hud-btn hud-archive" title="Memory Archive (Tab)">💗 <span class="hud-mem">0</span></button>
      </section>
      <section class="hud-bottom">
        <div class="hud-energy"><span>ENERGY</span><div class="hud-bar"><i></i></div><b>100</b></div>
        <div class="hud-time"><span>MISSION TIME</span><b>00:00</b></div>
        <div class="hud-keys"><kbd>WASD</kbd> move <kbd>E</kbd> interact <kbd>M</kbd> map <kbd>H</kbd> hint <kbd>Tab</kbd> memories <kbd>Esc</kbd> pause</div>
      </section>
      <section class="touch-ctrls">
        <button class="tbtn tbtn-use" aria-label="Use">USE</button>
        <button class="tbtn tbtn-map" aria-label="Map">MAP</button>
        <button class="tbtn tbtn-hint" aria-label="Hint">?</button>
        <button class="tbtn tbtn-pause" aria-label="Pause">❚❚</button>
      </section>
    </div>`);
    root.appendChild(this.node);
    this.mini = this.node.querySelector('.hud-mini');
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.mini.width = 180 * dpr; this.mini.height = 118 * dpr;
    this.miniCtx = this.mini.getContext('2d');
    this.miniCtx.scale(dpr, dpr);
    this.q = (s) => this.node.querySelector(s);
    this.last = {};
    this.q('.tbtn-use').addEventListener('click', () => game.interact());
    this.q('.tbtn-map').addEventListener('click', () => game.toggleMap());
    this.q('.tbtn-hint').addEventListener('click', () => game.askHint());
    this.q('.tbtn-pause').addEventListener('click', () => game.pause());
    this.q('.hud-archive').addEventListener('click', () => game.openArchive());
  }

  show(on) {
    this.node.classList.toggle('hidden', !on);
    if (on && !this.stopFace) this.stopFace = portrait(this.q('.hud-face'), 'luna', { scale: 1.25, shadow: false, mood: () => this.game.world.player.mood, color: this.game.cfg.playerAccentColor });
    if (!on) { this.stopFace?.(); this.stopFace = null; }
  }

  set(sel, value, prop = 'textContent') {
    if (this.last[sel] === value) return;
    this.last[sel] = value;
    this.q(sel)[prop] = value;
  }

  update(s) {
    this.set('.hud-name', s.playerName.toUpperCase());
    this.set('.hud-lv', `LEVEL ${s.level} · ${s.levelName.toUpperCase()}`);
    this.set('.hud-obj', s.objective);
    this.set('.hud-sub', s.sub || '');
    this.set('.hud-room', (s.room || 'Corridor').toUpperCase());
    this.set('.hud-diff', s.difficulty.toUpperCase());
    this.q('.hud-diff').dataset.d = s.difficulty;
    this.set('.hud-mem', `${s.memories}/${s.memTotal}`);
    const e = Math.max(0, Math.round(s.energy));
    this.set('.hud-energy b', String(e));
    const bar = this.q('.hud-energy i');
    bar.style.width = e + '%';
    this.q('.hud-energy').classList.toggle('low', e <= 30);
    this.q('.hud-prog i').style.width = Math.round(s.progress * 100) + '%';
    this.set('.hud-time b', fmt(s.time));
    this.q('.hud-keys').classList.toggle('hidden', !s.showControls);
    this.q('.tbtn-use').classList.toggle('ready', !!s.canUse);
    this.q('.tbtn-hint').disabled = !s.hintsAllowed;
    this.game.world.drawMap(this.miniCtx, 180, 118);
  }
}
