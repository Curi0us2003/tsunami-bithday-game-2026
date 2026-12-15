// THE CAREFREE SHIP — a no-objective, feel-good mode. Two-step gate, then free roaming:
// games in the corners, photo walls with Bolt as tour guide, door puzzles, random events.
import * as L from './layout.js';
import { CarefreeWorld } from './CarefreeWorld.js';
import { carefreeGate } from './gate.js';
import { doorPuzzle, playGame } from './games.js';
import { panel } from './panel.js';
import { SHIP_FACTS, SNACKS, BOOKS, NAP_LINES, PIANO_TUNES, photoPool, hangPhotos, pick } from './content.js';
import { BANTER, playBanter, makeBanterDeck } from '../banter.js';
import { el, esc, wait } from '../ui/dom.js';
import { toast, roomBanner } from '../ui/dialogue.js';
import { openViewer } from '../ui/photos.js';
import { audio } from '../core/audio.js';

const KEY = 'echoes-carefree-v1';
function loadState() {
  try { const s = JSON.parse(localStorage.getItem(KEY)) || {}; return { doors: s.doors || [], best: s.best || {}, visits: s.visits || 0, waterings: s.waterings || 0, kittens: s.kittens || 0 }; }
  catch { return { doors: [], best: {}, visits: 0, waterings: 0, kittens: 0 }; }
}
function saveState(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private window: fine */ } }

const loadImg = (src) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

// random feel-good events: a new one every minute or so
const EVENTS = ['meltdown', 'gravity', 'disco', 'meteors', 'bubbles', 'blackout', 'kitten'];

export class CarefreeMode {
  constructor(game) {
    this.game = game;
    this.cfg = game.cfg;
    this.ui = game.ui;
    this.input = game.input;
    this.state = loadState();
    this.mode = 'gate';
  }

  /** the two-step check (over the title screen). Resolves true when passed. */
  gate() { return carefreeGate(this.ui, this.cfg); }

  /** build the ship and play. Resolves when she leaves. */
  async start() {
    this.state.visits++; saveState(this.state);
    this.world = new CarefreeWorld(this.game.canvas, this._hooks());
    this.world.setUnlocked(this.state.doors);
    this._buildHud();
    this.chat = 14; this.eventIn = 35 + Math.random() * 15; this.event = null;
    this.deck = makeBanterDeck(BANTER); this.facts = makeBanterDeck(SHIP_FACTS.map((f) => [['bolt', f, 'happy']]));
    this.toldExhibit = new Set();
    audio.setTrack('explore');
    // hang the photos (random every visit)
    const hung = hangPhotos(L.EXHIBITS, photoPool(this.cfg));
    const imgs = await Promise.all(hung.flatMap((e) => e.photos.map((p) => loadImg(p.src))));
    let k = 0;
    if (!this.world) return;
    this.world.exhibits = hung.map((e) => ({ ...e, photos: e.photos.map((p) => { const img = imgs[k++]; return img ? { ...p, img, ratio: img.naturalWidth / img.naturalHeight } : null; }).filter(Boolean) }));
    const exit = new Promise((r) => { this._exit = r; });
    this.mode = 'play';
    this.world.frozen = false;
    roomBanner(this.ui, 'The Carefree Ship');
    await wait(1600);
    this.say([['bolt', this.state.visits === 1 ? 'Welcome aboard the Carefree Ship! No missions. No timers. Just us.' : 'We\'re back! I missed this place.', 'love'], ['luna', 'So… what do we do here?', 'normal'], ['bolt', 'Anything! Games in every corner, photos on the walls, snacks in the galley. Go explore!', 'happy']]);
    return exit;
  }

  _hooks() {
    return {
      accent: () => this.cfg.playerAccentColor,
      shakeEnabled: () => this.game.settings.shake,
      onRoom: (room) => { if (this.mode === 'play') { roomBanner(this.ui, room.name); this.hud.room.textContent = room.name.toUpperCase(); } },
      promptFor: (n) => this.promptFor(n),
      targets: () => this.targets(),
      onBubblePop: (left) => { if (this.event?.id === 'bubbles') { this.event.popped = (this.event.popped || 0) + 1; this._eventText(`Bubbles popped: ${this.event.popped}`); } },
      onBoltArrived: () => { const r = this._arrive; this._arrive = null; r?.(); },
    };
  }

  // ------------------------------------------------------------------ HUD
  _buildHud() {
    const touch = matchMedia('(pointer: coarse)').matches;
    const n = el(`<div class="cf-hud">
      <div class="cf-tl"><b>THE CAREFREE SHIP</b><span class="cf-room">GRAND ATRIUM</span></div>
      <div class="cf-event hidden" aria-live="polite"><b></b><span></span></div>
      <canvas class="cf-mini" width="200" height="130" aria-label="Minimap"></canvas>
      ${touch ? '' : '<div class="cf-keys"><kbd>WASD</kbd> move <kbd>E</kbd> interact <kbd>M</kbd> map <kbd>Esc</kbd> menu</div>'}
      <div class="cf-touch">${touch ? '<button class="tbtn cf-use">USE</button>' : ''}<button class="tbtn cf-map" aria-label="Map">MAP</button><button class="tbtn cf-pause" aria-label="Menu">❚❚</button></div>
    </div>`);
    this.ui.appendChild(n);
    const mini = n.querySelector('.cf-mini'), dpr = Math.min(devicePixelRatio || 1, 2);
    mini.width = 200 * dpr; mini.height = 130 * dpr;
    this.miniCtx = mini.getContext('2d'); this.miniCtx.scale(dpr, dpr);
    n.querySelector('.cf-use')?.addEventListener('click', () => this.interact());
    n.querySelector('.cf-map').addEventListener('click', () => this.openMap());
    n.querySelector('.cf-pause').addEventListener('click', () => this.pause());
    this.hud = { node: n, room: n.querySelector('.cf-room'), event: n.querySelector('.cf-event') };
  }

  _eventText(sub, title) {
    const e = this.hud.event;
    if (title != null) e.querySelector('b').textContent = title;
    e.querySelector('span').textContent = sub || '';
    e.classList.toggle('hidden', !title && !e.querySelector('b').textContent);
  }

  // ------------------------------------------------------------------ frame
  frame(dt) {
    const w = this.world;
    if (!w) return;
    if (this.mode === 'play' && !w.frozen) {
      const inp = this.input;
      if (inp.hit('e', ' ', 'enter')) this.interact();
      if (inp.hit('m')) this.openMap();
      if (inp.hit('escape')) this.pause();
      this._tick(dt);
    }
    w.update(dt, this.input);
    w.render(dt);
    if (this.mode === 'play') w.drawMap(this.miniCtx, 200, 130);
    const pl = w.player;
    audio.setHover(this.mode === 'play' ? Math.min(1, Math.hypot(pl.vx, pl.vy) / 245) : 0);
    if (w.bolt.moving && this.mode === 'play') { this._track = (this._track || 0) - dt; if (this._track <= 0) { audio.sfx('track'); this._track = 0.19; } }
  }

  _tick(dt) {
    const w = this.world;
    // chatter: ship facts and little conversations
    this.chat -= dt;
    if (this.chat <= 0 && !w.bolt.say && !w.player.say && !this._talk) {
      this.chat = 32 + Math.random() * 25;
      this.say(Math.random() < 0.55 ? this.deck() : this.facts());
    }
    // Bolt notices photo walls as she walks past and tells her about them
    for (const e of w.exhibits) {
      if (!e.photos.length || this.toldExhibit.has(e.id)) continue;
      if (Math.hypot(w.player.x - e.x, w.player.y - (e.y + 50)) < 150 && !w.bolt.say && !this._talk) {
        this.toldExhibit.add(e.id);
        this.say([['bolt', e.photos[0].line, 'love']]);
        break;
      }
    }
    // random events
    if (this.event) {
      this.event.t -= dt;
      if (this.event.t <= 0) this.endEvent(false);
      else if (this.event.id !== 'kitten' && this.event.id !== 'bubbles') this._eventText(`${Math.ceil(this.event.t)}s`);
      if (this.event?.id === 'meltdown' && (this._alarm = (this._alarm || 0) - dt) <= 0) { audio.sfx('alarm'); this._alarm = 2.2; }
    } else if ((this.eventIn -= dt) <= 0) this.startEvent();
  }

  say(lines) {
    if (!this.world || this.mode === 'gone') return; // she already left the ship
    this._talk?.();
    this._talk = playBanter(this.world, lines, this.cfg, () => { this._talk = null; });
  }

  // ------------------------------------------------------------------ events
  startEvent(id = pick(EVENTS.filter((e) => e !== this._lastEvent))) {
    const w = this.world;
    this._lastEvent = id;
    const E = (t, title, lines) => { this.event = { id, t }; this._eventText('', title); if (lines) this.say(lines); };
    if (id === 'meltdown') {
      w.fx.alarm = true; w.fx.darkTarget = 0.5; w.shake = 8;
      E(60, '⚠ REACTOR MELTDOWN (probably fine)', [['bolt', 'Uh-oh. The reactor is making the "uh-oh" noise!', 'surprised'], ['luna', 'Where is it?', 'normal'], ['bolt', 'Reactor Room! Follow the arrow and give it a pat. It just needs love.', 'worried']]);
    } else if (id === 'gravity') {
      w.fx.slippery = true; E(20, '🌀 GRAVITY GLITCH', [['bolt', 'Gravity glitch! Wheeee! Everything is floaty!', 'happy'], ['luna', 'I can\'t stop drifting!', 'surprised']]);
    } else if (id === 'disco') {
      w.fx.disco = true; E(20, '🪩 DISCO MALFUNCTION', [['bolt', 'The lights are stuck on PARTY MODE. Nothing I can do. Must… dance…', 'happy']]);
    } else if (id === 'meteors') {
      w.startMeteors(true); w.fx.darkTarget = 0.42; E(25, '☄ METEOR SHOWER', [['bolt', 'Meteor shower outside! Quick — make a wish!', 'surprised'], ['luna', 'Done.', 'love'], ['bolt', 'What did you wish for?', 'think'], ['luna', 'Secret. But it\'s already sort of true.', 'love']]);
    } else if (id === 'bubbles') {
      w.spawnBubbles(30); this.event = { id, t: 35, popped: 0 }; this._eventText('Bubbles popped: 0', '🫧 BUBBLE LEAK');
      this.say([['bolt', 'Someone left the bubble machine on! Pop them all!', 'happy']]);
    } else if (id === 'blackout') {
      w.fx.darkTarget = 0.94; w.fx.flashlight = true; audio.sfx('powerdown');
      E(14, '🔦 POWER NAP', [['bolt', 'The ship is taking a power nap. Stay close — I brought a flashlight!', 'happy']]);
    } else if (id === 'kitten') {
      const r = w.spawnKitten();
      if (!r) { this.eventIn = 20; return; }
      this.event = { id, t: 90 }; this._eventText(`Last seen: ${r.name}`, '🐱 A STOWAWAY!');
      this.say([['bolt', 'Did you hear that? …Meow? A space kitten snuck aboard!', 'surprised'], ['luna', 'Let\'s find it!', 'happy']]);
    }
  }

  endEvent(solved) {
    const w = this.world, e = this.event;
    if (!e) return;
    this.event = null;
    this.eventIn = 55 + Math.random() * 45;
    this._eventText('', '');
    w.fx.alarm = false; w.fx.slippery = false; w.fx.disco = false; w.fx.flashlight = false; w.fx.darkTarget = 0.3; w.startMeteors(false);
    if (e.id === 'meltdown' && !solved) {
      for (let i = 0; i < 40; i++) setTimeout(() => w.burst(w.player.x + (Math.random() - 0.5) * 300, w.player.y - 100, '255,240,200', 3, 120), i * 40);
      this.say([['bolt', 'Phew… the reactor got bored and made popcorn instead. 🍿', 'happy'], ['luna', 'Best meltdown ever.', 'happy']]);
    } else if (e.id === 'bubbles') this.say([['bolt', `${e.popped || 0} bubbles popped! New ship record, probably.`, 'happy']]);
    else if (e.id === 'blackout') { audio.sfx('powerup'); this.say([['bolt', 'And we\'re back! Did you miss me? (You couldn\'t see me. I was right here.)', 'happy']]); }
    else if (e.id === 'kitten' && !solved) { w.kitten = null; this.say([['bolt', 'The kitten wandered off to nap somewhere. Cats.', 'think']]); }
    else if (e.id === 'gravity') this.say([['bolt', 'Gravity restored! Everyone back on the floor.', 'happy']]);
  }

  targets() {
    const out = [];
    if (this.event?.id === 'meltdown') { const s = L.SPOTS.find((q) => q.id === 'reactor'); out.push({ x: s.x, y: s.y, color: '#ff4d6a' }); }
    if (this.event?.id === 'kitten' && this.world.kitten) out.push({ x: this.world.kitten.x, y: this.world.kitten.y, color: '#ffd24a' });
    return out;
  }

  // ------------------------------------------------------------------ interactions
  promptFor(n) {
    if (n.type === 'game') return `Play ${n.item.name}${this.state.best[n.item.id] ? ` · best ${this.state.best[n.item.id]}` : ''}`;
    if (n.type === 'spot') return n.item.id === 'reactor' && this.event?.id === 'meltdown' ? 'Calm the reactor!' : n.item.id === 'jukebox' && this.world.fx.disco ? 'Stop the party' : n.item.label;
    if (n.type === 'exhibit') return `Look at the photo${n.item.photos.length > 1 ? 's' : ''}`;
    if (n.type === 'door') return 'Solve the door puzzle';
    if (n.type === 'kitten') return 'Pet the space kitten';
    if (n.type === 'bolt') return `Say hi to ${this.cfg.companionRobotName}`;
    return null;
  }

  async overlay(fn) {
    this.mode = 'overlay';
    this.world.frozen = true;
    this.input.clear();
    try { return await fn(); }
    finally { this.mode = 'play'; this.world.frozen = false; this.input.clear(); }
  }

  async interact() {
    if (this.mode !== 'play') return;
    const n = this.world.near, w = this.world;
    if (!n) return;
    if (n.type === 'game') {
      const photos = [...(this.cfg.herGallery || []).map((p) => p.src), ...(this.cfg.ourFavourites || []).map((p) => p.src)];
      const r = await this.overlay(() => playGame(this.ui, n.item.id, { cfg: this.cfg, photos, best: this.state.best }));
      if (r && r.score > (this.state.best[n.item.id] || 0)) { this.state.best[n.item.id] = r.score; saveState(this.state); toast(this.ui, `🏆 New ${esc(n.item.name)} high score: <b>${r.score}</b>`); w.celebrate(2); }
      if (r) this.say([['bolt', pick(['You\'re a natural!', 'Again! Again!', 'I\'m telling everyone about that score.', 'That was so fun to watch.']), 'happy']]);
    } else if (n.type === 'door') {
      const ok = await this.overlay(() => doorPuzzle(this.ui, n.item.lock));
      if (ok) {
        this.state.doors.push(n.item.id); saveState(this.state);
        w.setUnlocked(this.state.doors); w.celebrate(1.4);
        this.say([['bolt', pick(['Door open! You make it look easy.', 'Ta-da! Puzzle smashed.', 'Click! That\'s the sound of genius.']), 'happy']]);
      }
    } else if (n.type === 'exhibit') {
      const e = n.item;
      w.boltGoTo({ x: e.x + 50, y: e.y + 46 });
      const items = e.photos.map((p) => ({ src: p.src, caption: `🤖 ${this.cfg.companionRobotName}: ${p.line}` }));
      await this.overlay(() => openViewer(items, 0, e.photos[0].title || 'Hall of Fame'));
      this.say([['bolt', pick(['Best wall on the ship.', 'I could look at these all day. I do, actually.', 'Hall of Fame material. Every single one.']), 'love']]);
    } else if (n.type === 'kitten') {
      w.kitten.happy = true; this.state.kittens++; saveState(this.state);
      audio.sfx('found'); w.burst(w.kitten.x, w.kitten.y - 20, '255,111,181', 16, 80, true);
      toast(this.ui, `🐱 You made a new friend! (kittens befriended: ${this.state.kittens})`);
      this.endEvent(true);
      this.say([['luna', 'Hi, little one!', 'love'], ['bolt', 'It\'s purring! Can we keep it? Please? I\'ll name it Byte.', 'love']]);
    } else if (n.type === 'bolt') {
      w.burst(w.bolt.x, w.bolt.y - 40, '255,111,181', 8, 60, true);
      this.say(this.deck());
    } else if (n.type === 'spot') await this.useSpot(n.item);
  }

  async useSpot(s) {
    const w = this.world;
    if (s.id === 'water') {
      this.state.waterings++; saveState(this.state);
      audio.sfx('pickup');
      for (let i = 0; i < 5; i++) setTimeout(() => w.burst(s.x + (Math.random() - 0.5) * 300, s.y + (Math.random() - 0.5) * 200, i % 2 ? '120,255,160' : '255,111,181', 10, 60, i % 2 === 0), i * 150);
      this.say([['bolt', pick(['The plants say thank you. (I speak plant.)', 'Look! A flower just bloomed. Show-off.', `Watered ${this.state.waterings} times. These are the happiest plants in space.`]), 'happy']]);
    } else if (s.id === 'stars') {
      w.setPlayerMood('love', 5);
      this.say(pick([[['luna', 'They look closer from here.', 'love'], ['bolt', 'Everything looks better from here. Mostly because of who\'s standing here.', 'love']], [['bolt', 'That one\'s yours. The brightest one. I named it.', 'love'], ['luna', 'What did you name it?', 'normal'], ['bolt', 'Psyduck Prime.', 'happy']]]));
    } else if (s.id === 'nap') {
      await this.overlay(async () => {
        const n = el(`<div class="cf-nap"><b>Z z z…</b><p>${esc(pick(NAP_LINES))}</p></div>`);
        this.ui.appendChild(n); requestAnimationFrame(() => n.classList.add('in'));
        await wait(3200); n.classList.remove('in'); await wait(500); n.remove();
      });
      w.setPlayerMood('happy', 3);
      this.say([['bolt', 'Good morning, sleepyhead! Fully recharged.', 'happy']]);
    } else if (s.id === 'snack') {
      const [what, line] = pick(SNACKS);
      audio.sfx('pickup'); toast(this.ui, `🍪 You got <b>${esc(what)}</b>!`);
      this.say([['bolt', line, 'happy']]);
    } else if (s.id === 'book') {
      const [title, line] = pick(BOOKS);
      audio.sfx('scan'); toast(this.ui, `📖 You read <b>${esc(title)}</b>`);
      this.say([['bolt', line, 'think']]);
    } else if (s.id === 'jukebox') {
      if (this.event?.id === 'disco') return this.endEvent(true);
      if (this.event) { this.say([['bolt', 'One thing at a time! The ship is busy being dramatic.', 'think']]); return; }
      this.startEvent('disco');
    } else if (s.id === 'piano') {
      const tune = pick(PIANO_TUNES);
      tune.forEach((m, i) => setTimeout(() => { audio.sfx('note', { midi: m }); w.emit({ x: s.x + (i - 3) * 14, y: s.y - 40, vx: 0, vy: -50, max: 1.2, size: 3, rgb: '255,210,80', glow: true }); }, i * 300));
      w.setBoltMood('happy', 3);
      this.say([['bolt', pick(['Encore! ENCORE!', 'That was beautiful. I\'m not crying, it\'s coolant.', 'Play it again at our wedding. I mean — at the party. Any party.']), 'love']]);
    } else if (s.id === 'reactor') {
      if (this.event?.id === 'meltdown') {
        audio.sfx('powerup'); w.shake = 6;
        for (let i = 0; i < 4; i++) setTimeout(() => w.burst(s.x, s.y - 90, '200,255,220', 20, 160), i * 120);
        this.endEvent(true); w.celebrate(2);
        toast(this.ui, '✅ Reactor calmed. It just needed a pat.');
        this.say([['bolt', 'You did it! The reactor is purring now. Hero of the ship!', 'love']]);
      } else this.say([['bolt', 'The reactor is happy. Humming, even. Listen: hmmmmm.', 'happy']]);
    } else if (s.id === 'directory') this.openMap();
  }

  async openMap() {
    if (this.mode !== 'play') return;
    await this.overlay(() => new Promise((res) => {
      const p = panel(this.ui, { title: 'Ship directory', kicker: 'THE CAREFREE SHIP', cls: 'cf-mapview', escValue: true });
      const W = Math.min(760, innerWidth - 60), H = Math.round(W * (L.WORLD.h / L.WORLD.w));
      p.body.innerHTML = `<canvas width="${W * 2}" height="${H * 2}" style="width:${W}px;height:${H}px"></canvas><p class="cf-msg">🟣 games · 🟡 door puzzles · 🩷 you</p>`;
      const c = p.body.querySelector('canvas').getContext('2d'); c.scale(2, 2);
      this.world.drawMap(c, W, H, { labels: true });
      const key = (e) => { if (e.key === 'm' || e.key === 'M') { e.preventDefault(); p.close(true); } };
      addEventListener('keydown', key);
      p.result.then(() => { removeEventListener('keydown', key); res(); });
    }));
  }

  async pause() {
    if (this.mode !== 'play') return;
    const a = await this.overlay(() => {
      const p = panel(this.ui, { title: 'Paused', kicker: 'THE CAREFREE SHIP', escValue: 'resume' });
      p.body.innerHTML = `<div class="cf-col"><button class="menu-btn primary" data-a="resume">Keep exploring</button><button class="menu-btn" data-a="map">Ship directory</button><button class="menu-btn" data-a="leave">Leave the Carefree Ship</button></div>`;
      p.body.querySelectorAll('[data-a]').forEach((b) => b.addEventListener('click', () => { audio.sfx('click'); p.close(b.dataset.a); }));
      setTimeout(() => p.body.querySelector('button').focus(), 200);
      return p.result;
    });
    if (a === 'map') return this.openMap();
    if (a === 'leave') this.leave();
  }

  leave() {
    this._talk?.();
    this.mode = 'gone';
    this.world?.destroy();
    this.hud?.node.remove();
    this.world = null;
    const r = this._exit; this._exit = null; r?.(true);
  }
}
