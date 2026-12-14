// Dev-only harness: opens one puzzle in the real mission panel.
// /lab.html?puzzle=circuit&diff=hard&variant=standard&seed=123
import './styles/tokens.css';
import './styles/base.css';
import { openMission } from './missions/missionPanel.js';
import { audio } from './core/audio.js';
import { makeRng, newSeed } from './core/rng.js';

const modules = Object.fromEntries(Object.entries(import.meta.glob('./missions/puzzles/*.js')).filter(([k]) => !k.endsWith('.logic.js')));
const q = new URLSearchParams(location.search);
const name = q.get('puzzle') || 'circuit';
const diff = q.get('diff') || 'hard';
const variant = q.get('variant') || 'standard';
const seed = +q.get('seed') || undefined;

let energy = 100;
const lab = (window.__lab = { events: [], panel: null, energy: () => energy });

const bar = document.getElementById('lab-bar');
bar.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:100;padding:6px 10px;font:12px monospace;color:#8fb0c8;background:#020509;display:flex;gap:10px;flex-wrap:wrap';
const names = Object.keys(modules).map((k) => k.split('/').pop().replace('.js', ''));
bar.innerHTML = names.map((n) => `<a style="color:${n === name ? '#36e2ff' : '#8fb0c8'}" href="?puzzle=${n}&diff=${diff}&variant=${variant}">${n}</a>`).join(' ') +
  ' | ' + ['normal', 'hard', 'insane'].map((d) => `<a style="color:${d === diff ? '#36e2ff' : '#8fb0c8'}" href="?puzzle=${name}&diff=${d}&variant=${variant}">${d}</a>`).join(' ') +
  ` | <a style="color:#8fb0c8" href="?puzzle=${name}&diff=${diff}&variant=${variant === 'final' ? 'standard' : 'final'}">variant:${variant}</a>`;

addEventListener('pointerdown', () => audio.unlock(), { once: true });
addEventListener('keydown', () => audio.unlock(), { once: true });

const key = `./missions/puzzles/${name}.js`;
if (!modules[key]) {
  document.body.insertAdjacentHTML('beforeend', `<p style="color:#ff4d6a;margin-top:60px;font-family:monospace">No puzzle "${name}"</p>`);
} else {
  modules[key]().then((puzzle) => {
    const data = {};
    if (puzzle.prepare) {
      // world-linked puzzles: pretend the player collected everything
      data.prepared = puzzle.prepare(diff, makeRng(seed || newSeed()), variant);
      data.collected = (data.prepared?.collectibles || []).map((c) => c.id);
    }
    lab.panel = openMission({
      puzzle, title: `${name} (lab)`, code: 'LAB', difficulty: diff, variant, seed, data, dev: true,
      getEnergy: () => energy,
      damage: (n) => (energy = Math.max(0, energy - n)),
      onComplete: (r) => lab.events.push({ type: 'complete', r }),
      onFail: (reason, retry) => lab.events.push({ type: 'fail', reason, retry }),
      onAbort: () => lab.events.push({ type: 'abort' }),
    });
  });
}
