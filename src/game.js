// Game controller: flow between screens, level lifecycle, missions, rewards, saving.
import { CFG } from './core/config.js';
import { audio } from './core/audio.js';
import { Input } from './core/input.js';
import { loadSave, writeSave, freshSave, clearSave, loadSettings } from './core/save.js';
import { getDiff, scoreLevel } from './core/difficulty.js';
import { makeRng, newSeed } from './core/rng.js';
import { World } from './world/World.js';
import { STATIONS, CLUE_SPOTS, EVIDENCE_SPOTS } from './world/shipMap.js';
import { LEVELS, BOLT_IDLE, BOLT_FAIL, BOLT_PET, fill, memoriesFor } from './levels.js';
import { ACHIEVEMENTS } from './achievements.js';
import { openMission } from './missions/missionPanel.js';
import { Hud } from './ui/hud.js';
import { Dialogue, toast, roomBanner } from './ui/dialogue.js';
import { el, esc, wait } from './ui/dom.js';
import {
  TitleScreen, birthdayIntro, characterIntro, settingsScreen, creditsScreen,
  levelSelect, pauseMenu, failureScreen, mapOverlay, confirmBox,
} from './ui/menus.js';
import { resultsScreen, memoryReveal, archiveRoom } from './ui/archive.js';
import { missionIntro } from './ui/missionIntro.js';
import { Finale } from './ui/finale.js';
import { playBanter, makeBanterDeck, BIRTHDAY_BANTER } from './banter.js';
import { BirthdayClock, celebratedThisYear, markCelebrated } from './core/birthday.js';
import { birthdayCelebration, BirthdayCountdown } from './ui/celebration.js';
import { CarefreeMode } from './carefree/mode.js';

const PUZZLES = Object.fromEntries(
  Object.entries(import.meta.glob('./missions/puzzles/*.js'))
    .filter(([k]) => !k.endsWith('.logic.js'))
    .map(([k, v]) => [k.split('/').pop().replace('.js', ''), v]),
);

const LIGHT_PHASE = (i, finished) => (i === 0 ? 'emergency' : i === 1 ? 'dim' : i === 7 || (i === 8 && !finished) ? 'core' : i >= 8 ? 'restored' : 'normal');
const STATION_VERB = {
  diagnostics: 'Run diagnostics', circuit: 'Restore power', memorySequence: 'Recover memories', codebreaker: 'Crack the airlock code',
  asteroids: 'Begin spacewalk', signal: 'Rebuild the signal', saboteur: 'Open the case file', heart: 'Awaken the Memory Core',
};
const pad2 = (n) => String(n).padStart(2, '0');
/** The journey is always played on Hard (no difficulty choice). */
const GAME_DIFFICULTY = 'hard';

export class Game {
  constructor(canvas, ui) {
    this.cfg = CFG;
    this.ui = ui;
    this.canvas = canvas;
    this.dev = new URLSearchParams(location.search).has('dev');
    this.save = loadSave();
    this.settings = loadSettings();
    this.input = new Input(canvas);
    this.mode = 'title';
    this.energy = 100;
    this.levelRun = null;
    this.panel = null;
    this.mapView = null;
    this.idle = 0;
    this.chat = 25;              // seconds until the robots chat on their own
    this.nextBanter = makeBanterDeck();
    this.nextBdayBanter = makeBanterDeck(BIRTHDAY_BANTER);
    this.world = new World(canvas, this._worldHooks());
    this.hud = new Hud(ui, this);
    // her birthday, every year: party mode all day, countdown on the eve, celebration at 12:00 AM
    this.party = false;
    this.countdown = new BirthdayCountdown(ui, CFG);
    this.bday = new BirthdayClock(CFG, {
      onCountdown: (s) => this.countdown.set(s),
      onMidnight: () => this.celebrate('midnight'),
      onParty: (on) => this.setParty(on),
    });
    this.dialogue = new Dialogue(ui, { player: CFG.playerRobotName, companion: CFG.companionRobotName, accent: CFG.playerAccentColor });
    audio.applySettings(this.settings);
    audio.setMusicFiles(CFG.music);
    this._frame = this._frame.bind(this);
    addEventListener('keydown', (e) => { if (e.key === 'Tab' && this.mode === 'play') { e.preventDefault(); this.openArchive(); } });
    addEventListener('pointerdown', () => audio.unlock(), { once: true });
    canvas.addEventListener('click', (e) => {
      if (this.dialogue.active) { this.dialogue.advance(); return; }
      // click Luna or Bolt for a little reaction (kisses, fainting, hugs…)
      const cf = this.carefree;
      const w = this.mode === 'play' ? this.world : this.mode === 'carefree' && cf?.mode === 'play' ? cf.world : null;
      const who = w?.robotAtScreen(e.clientX, e.clientY);
      if (who) { w.react(who); audio.sfx('pickup', { pitch: who === 'luna' ? 1.3 : 0.9 }); }
    });
  }

  get diff() { return getDiff(this.save?.difficulty); }
  get levelDef() { return LEVELS[this.save?.level ?? 0]; }
  get ls() { return this.save.levelState[this.save.level] || (this.save.levelState[this.save.level] = {}); }
  persist() { if (this.save) { this.save.settings = this.settings; writeSave(this.save); } }

  // ================================================================ boot / menus
  boot() {
    this.last = performance.now();
    requestAnimationFrame(this._frame);
    this.showTitle();
    this.bday.start();
    this.setParty(this.bday.party);
    // opened on her birthday (after midnight): celebrate once this year
    if (this.party && !celebratedThisYear(this.bday.year)) setTimeout(() => this.celebrate('today'), 2600);
  }

  setParty(on) {
    this.party = on;
    this.world.party = on;
    if (this.carefree?.world) this.carefree.world.party = on;
    if (on && !this.ribbon) {
      this.ribbon = el(`<div class="bday-ribbon">🎂 HAPPY BIRTHDAY, ${esc(this.cfg.herName.toUpperCase())} 🎂</div>`);
      this.ui.appendChild(this.ribbon);
    } else if (!on) { this.ribbon?.remove(); this.ribbon = null; }
  }

  /** the big birthday celebration, over whatever is happening (which pauses meanwhile) */
  async celebrate(kind = 'today') {
    if (this._celebrating) return;
    this._celebrating = true;
    if (kind !== 'cake') markCelebrated(this.bday.year);
    this.countdown.remove();
    const cf = this.carefree;
    const wasPlay = this.mode === 'play', cfPlay = this.mode === 'carefree' && cf?.mode === 'play';
    if (wasPlay) { this.mode = 'overlay'; this.world.frozen = true; }
    if (cfPlay) { cf.mode = 'overlay'; cf.world.frozen = true; }
    this.input.clear();
    this._banter?.(); this._banter = null;
    try {
      await birthdayCelebration(this.ui, this.cfg, { kind, day: this.bday.bd.day, month: this.bday.bd.month });
    } finally {
      this._celebrating = false;
      this.input.clear();
      if (wasPlay && this.mode === 'overlay') { this.mode = 'play'; this.world.frozen = false; }
      if (cfPlay && cf.world) { cf.mode = 'play'; cf.world.frozen = false; }
      audio.setTrack(this.mode === 'title' || this.mode === 'carefree-gate' ? 'menu' : this.mode === 'finale' ? 'final' : 'explore');
      if (wasPlay) this.world.react('heart');
      if (cfPlay && cf.world) cf.world.react('heart');
    }
  }

  showTitle() {
    this.mode = 'title';
    this.hud.show(false);
    this.world.frozen = true;
    this.title?.destroy();
    this.title = new TitleScreen(this.ui, this);
    audio.setTrack('menu');
  }

  async onMenu(id) {
    const t = this.title;
    if (id === 'continue') { t.destroy(); this.title = null; return this.continueGame(); }
    if (id === 'new') {
      if (this.save?.started && !(await confirmBox(this.ui, 'Start a new mission?', 'Your current progress, memories and scores will be erased.', 'Start over'))) return;
      t.destroy(); this.title = null;
      return this.newGame();
    }
    if (id === 'archive') return this.openArchive();
    if (id === 'carefree') return this.enterCarefree();
    if (id === 'settings') { await settingsScreen(this.ui, this); t.renderMenu(); return; }
    if (id === 'credits') return creditsScreen(this.ui, this.cfg);
    if (id === 'levels') {
      const l = await levelSelect(this.ui);
      if (l == null) return;
      t.destroy(); this.title = null;
      return this.devStart(l);
    }
  }

  /** THE CAREFREE SHIP: two-step gate over the title, then free roaming until she leaves. */
  async enterCarefree() {
    if (this.carefree) return;
    this.mode = 'carefree-gate';
    const cm = (this.carefree = new CarefreeMode(this));
    const passed = await cm.gate();
    if (!passed) { this.carefree = null; this.mode = 'title'; this.title?.renderMenu(); return; }
    this.title?.destroy(); this.title = null;
    this.hud.show(false);
    this.mode = 'carefree';
    await cm.start();
    this.carefree = null;
    this.world.resize();
    this.showTitle();
  }

  async newGame() {
    this.mode = 'story';
    audio.setTrack('menu');
    await birthdayIntro(this.ui, this.cfg);
    await characterIntro(this.ui, this.cfg);
    const settings = this.settings;
    this.save = freshSave(GAME_DIFFICULTY);
    this.save.settings = settings;
    this.save.started = true;
    this.persist();
    await this.startLevel(0, { cinematic: true });
  }

  async continueGame() {
    if (!this.save) return this.newGame();
    await this.startLevel(this.save.level, { resume: true });
    toast(this.ui, `Welcome back, ${esc(this.cfg.playerRobotName)}. <b>${esc(this.levelDef.name)}</b>`);
  }

  async devStart(level) {
    this.save = freshSave(GAME_DIFFICULTY);
    this.save.started = true;
    this.save.level = level;
    for (let i = 0; i < level; i++) { this.save.memories.push(...memoriesFor(i)); this.save.completed[i] = { score: 0, rating: 'C', dev: true }; }
    this.persist();
    await this.startLevel(level, { intro: true });
  }

  // ================================================================ levels
  async startLevel(i, { restart = false, cinematic = false, resume = false, intro = !resume, card = !restart } = {}) {
    this._banter?.(); this._banter = null;
    const s = this.save;
    const L = LEVELS[i];
    s.level = i;
    const prev = s.levelState[i];
    let ls = prev;
    if (!ls || restart) {
      const keepStage = restart && L.type === 'multistage' && s.difficulty !== 'insane' ? prev?.stage || 0 : 0;
      ls = s.levelState[i] = { seed: newSeed(), collected: [], stage: keepStage, opened: false, tutorial: 0 };
    }
    if ((L.type === 'clues' || L.type === 'investigation') && !ls.prepared) {
      const mod = await PUZZLES[L.puzzle]();
      ls.prepared = mod.prepare(s.difficulty, makeRng(ls.seed), 'standard');
    }
    this.energy = 100;
    this.levelRun = {
      seconds: 0, hits: 0, mistakes: 0, hintsUsed: 0, results: [],
      restarts: restart ? (this.levelRun?.restarts || 0) + 1 : 0,
    };
    if (restart) s.stats.restarts++;
    this.persist();

    this.world.setLevel(i, this.diff, { spawn: L.spawn, lightPhase: LIGHT_PHASE(i, s.finished) });
    this.world.setKeepsakesFound(s.keepsakes || []);
    this.world.bolt.path = null;
    this.world.player.invuln = 2.5; // brief spawn protection (blinks)
    this.refreshWorld();
    this.hud.show(true);
    this.mode = 'play';
    this.world.frozen = false;
    this.idle = 0;
    audio.setTrack(i >= 8 && s.finished ? 'final' : 'explore');
    audio.setAmbience(i >= 8 && s.finished ? 0.4 : 1);

    if (card && !(i === 8 && s.finished)) {
      this.mode = 'story'; this.world.frozen = true;
      await missionIntro(this.ui, L, this.cfg, s.difficulty);
      this.mode = 'play'; this.world.frozen = false;
    }
    if (cinematic && i === 0) await this.awakening();
    else if (intro && L.intro?.length) await this.say(L.intro);
    if (i === 8 && !s.finished) this.world.boltGoTo({ x: 1250, y: 880 }, { x: 1250, y: 640 }, { x: 1150, y: 600 }, { x: 1150, y: 300 }, { x: 1220, y: 230 });
  }

  /** Level 0 opening: Luna boots up, Bolt rolls in. */
  async awakening() {
    const w = this.world;
    this.mode = 'story';
    w.frozen = true;
    w.teleport(1150, 225);
    w.bolt.x = 1400; w.bolt.y = 330;
    w.setPlayerMood('sleep', 999);
    const veil = el(`<div class="boot-veil"><div class="boot-lines"></div></div>`);
    this.ui.appendChild(veil);
    const lines = ['> EMERGENCY POWER ....... 3%', '> MEMORY CORE ........... CORRUPTED', `> UNIT ${this.cfg.playerRobotName.toUpperCase()} ............ REBOOTING`, '> HELLO?'];
    const box = veil.querySelector('.boot-lines');
    for (const l of lines) {
      const p = document.createElement('p'); box.appendChild(p);
      for (let k = 1; k <= l.length; k++) { p.textContent = l.slice(0, k); if (k % 2) audio.sfx('type'); await wait(22); }
      await wait(320);
    }
    await wait(500);
    veil.classList.add('fade');
    setTimeout(() => veil.remove(), 1400);
    await wait(900);
    w.setPlayerMood('surprised', 1.6);
    audio.sfx('luna');
    await wait(900);
    w.boltGoTo({ x: 1300, y: 320 }, { x: 1195, y: 238 });
    await new Promise((r) => { this._boltArrived = r; });
    w.setBoltMood('happy', 2);
    await this.say(LEVELS[0].intro);
    w.setPlayerMood('happy', 2);
    this.ls.tutorial = 1; // movement step
    this.mode = 'play';
    w.frozen = false;
    toast(this.ui, this.isTouch() ? 'Drag on the left side of the screen to move' : 'Move with <kbd>W A S D</kbd> or the arrow keys');
  }

  isTouch() { return matchMedia('(pointer: coarse)').matches; }

  say(lines) {
    const prevMode = this.mode;
    this.world.frozen = true;
    const filled = lines.map(([who, text]) => [who, fill(text, this.cfg)]);
    const mood = { boltHappy: 'happy', boltSad: 'sad', boltThink: 'think', boltWorried: 'worried', boltSurprised: 'surprised', boltLove: 'love' }[filled[0]?.[0]];
    if (mood) this.world.setBoltMood(mood, 4);
    return this.dialogue.play(filled).then(() => {
      if (this.mode === 'play' || prevMode === 'play') this.world.frozen = false;
    });
  }

  refreshWorld() {
    const s = this.save, i = s.level, L = LEVELS[i], ls = this.ls;
    // stations
    const st = {};
    LEVELS.forEach((lv) => {
      if (lv.type === 'multistage') {
        lv.stages.forEach((sg, k) => {
          st[sg.station] = i > 7 || (i === 7 && k < ls.stage) ? 'done' : i === 7 && k === ls.stage ? 'active' : 'offline';
        });
      } else if (lv.station) {
        st[lv.station] = lv.index < i || (s.finished && lv.index === 8) ? 'done' : lv.index === i ? 'active' : 'offline';
      }
    });
    if (i === 0 && (ls.tutorial || 0) < 1) st.diagnostics = 'offline';
    this.world.setStations(st);
    // collectibles
    let items = [];
    if (L.type === 'clues' && ls.prepared) {
      items = ls.prepared.collectibles.map((c, k) => ({ ...c, kind: 'clue', label: `T${(String(c.title).match(/Terminal (\d+)/) || [])[1] || k + 1}`, x: CLUE_SPOTS[k % CLUE_SPOTS.length].x, y: CLUE_SPOTS[k % CLUE_SPOTS.length].y }));
    } else if (L.type === 'investigation' && ls.prepared) {
      const used = {};
      items = ls.prepared.collectibles.map((c) => {
        const room = EVIDENCE_SPOTS[c.room] ? c.room : 'command';
        const n = (used[room] = (used[room] || 0) + 1) - 1;
        const spot = EVIDENCE_SPOTS[room][n % EVIDENCE_SPOTS[room].length];
        const off = Math.floor(n / EVIDENCE_SPOTS[room].length) * 26;
        return { ...c, kind: 'evidence', x: spot.x + off, y: spot.y + off * 0.4 };
      });
    }
    for (const it of items) it.read = ls.collected.includes(it.id);
    this.world.setCollectibles(items);
  }

  objective() {
    const s = this.save, L = this.levelDef, ls = this.ls;
    let obj = fill(L.objective, this.cfg), sub = '', prog = 0;
    if (s.level === 0) {
      if ((ls.tutorial || 0) < 2) { obj = 'Get your bearings — try moving around'; sub = this.isTouch() ? 'Drag on the left side to move' : 'W A S D / arrow keys'; prog = 0.15; }
      else { prog = 0.5; sub = 'Walk to the glowing console and press E'; }
    } else if (L.type === 'clues' || L.type === 'investigation') {
      const total = ls.prepared?.collectibles.length || 0, got = ls.collected.length;
      sub = `${L.type === 'clues' ? 'Terminals read' : 'Evidence found'}: ${got}/${total}`;
      prog = total ? (got / total) * 0.7 : 0;
    } else if (L.type === 'multistage') {
      const sg = L.stages[ls.stage];
      sub = sg ? `${sg.title} (${ls.stage + 1}/${L.stages.length})` : '';
      prog = ls.stage / L.stages.length;
    } else if (L.type === 'finale' && s.finished) {
      obj = 'Explore the restored ship'; sub = 'Visit the Memory Archive any time'; prog = 1;
    }
    return { obj, sub, prog };
  }

  // ================================================================ frame
  _frame(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (this.mode === 'carefree' && this.carefree) {
      this.carefree.frame(dt);
      this.input.endFrame();
      requestAnimationFrame(this._frame);
      return;
    }
    const inWorld = this.mode !== 'title' && this.mode !== 'finale' && this.mode !== 'carefree-gate' && this.mode !== 'carefree';
    if (inWorld) {
      if (this.mode === 'play' && !this.dialogue.active) this._playInput(dt);
      else if (this.dialogue.active && this.input.hit('e', ' ', 'enter')) this.dialogue.advance();
      this.world.update(dt, this.input);
      this.world.render(dt);
      if (this.mode === 'play' || this.mode === 'mission') this.levelRun && (this.levelRun.seconds += dt);
      if (this.save && this.levelRun) {
        const o = this.objective();
        this.hud.update({
          playerName: this.cfg.playerRobotName, level: this.save.level, levelName: this.levelDef.name,
          objective: o.obj, sub: o.sub, progress: o.prog, room: this.world.currentRoom?.name,
          difficulty: this.save.difficulty, memories: this.save.memories.length, memTotal: this.cfg.memories.length, energy: this.energy,
          time: this.levelRun.seconds, showControls: this.settings.showControls && !this.isTouch(),
          canUse: !!this.world.near, hintsAllowed: this.diff.hints,
        });
      }
      const pl = this.world.player;
      audio.setHover(this.mode === 'play' ? Math.min(1, Math.hypot(pl.vx, pl.vy) / 235) : 0);
      if (this.world.bolt.moving && this.mode === 'play') { this._track = (this._track || 0) - dt; if (this._track <= 0) { audio.sfx('track'); this._track = 0.19; } }
      if (this.world.danger > 0.3 && this.mode === 'play') {
        this._beat = (this._beat || 0) - dt;
        if (this._beat <= 0) { audio.sfx('heartbeat'); this._beat = 1.1 - this.world.danger * 0.7; }
      }
    }
    this.input.endFrame();
    requestAnimationFrame(this._frame);
  }

  _playInput(dt) {
    const inp = this.input;
    if (inp.hit('e', ' ', 'enter')) this.interact();
    if (inp.hit('m')) this.toggleMap();
    if (inp.hit('h')) this.askHint();
    if (inp.hit('escape')) this.pause();
    if (this.dev && inp.hit('f9')) this.devApi().solve();
    // the robots chat now and then while she explores
    this.chat -= dt;
    if (this.chat <= 0 && !this.world.bolt.say && !this.world.player.say && !this._banter) this.banter();
    // idle hints
    this.idle += dt;
    if (this.diff.idleHints && this.idle > 55 && !this.world.bolt.say) {
      this.idle = 0;
      this.world.boltSay(fill(this.levelDef.hint, this.cfg), 'think', 6);
    }
  }

  // ================================================================ world hooks
  _worldHooks() {
    return {
      accent: () => this.cfg.playerAccentColor,
      shakeEnabled: () => this.settings.shake,
      onMove: (d) => {
        if (this.save?.level === 0 && this.ls.tutorial === 1) {
          this._moved = (this._moved || 0) + d;
          if (this._moved > 160) {
            this.ls.tutorial = 2; this.persist(); this.refreshWorld();
            this.world.boltSay('Nice moves! Now the glowing console — walk up to it and press E.', 'happy', 5);
            toast(this.ui, `Tip: <kbd>M</kbd> opens the ship map · <kbd>H</kbd> asks ${esc(this.cfg.companionRobotName)} for a hint`);
          }
        }
      },
      onRoom: (room) => {
        if (this.mode !== 'play') return;
        roomBanner(this.ui, room.name);
        if (room.id === 'observation') this.save.stats.observationVisited = true;
      },
      onBoltArrived: () => { const r = this._boltArrived; this._boltArrived = null; r?.(); },
      onKeepsakeRevealed: (k) => { if (this.mode === 'play') this.world.boltSay(`Ooh! What's this? ${k.name.charAt(0).toUpperCase() + k.name.slice(1)}!`, 'surprised', 4); },
      onBoltNotice: () => { if (this.mode === 'play' && !this.world.bolt.say && this.save?.level > 0) this.world.boltSay('There — that console! That\'s the one.', 'happy', 2.6); },
      onLockedDoor: (d) => { if (this.mode === 'play') this.world.boltSay('That door is sealed. We\'ll get there — one mission at a time.', 'worried', 3.2); },
      onSpotted: () => { this.world.boltSay('Drone! It saw you — RUN!', 'surprised', 2.4); },
      onHit: (dmg) => this.drainEnergy(dmg, 'A security drone overloaded your systems.'),
      promptFor: (n) => this.promptFor(n),
      objectiveTargets: () => this.objectiveTargets(),
      extraMapMarkers: () => [],
    };
  }

  drainEnergy(n, reason) {
    this.energy = Math.max(0, this.energy - n);
    if (this.levelRun) this.levelRun.hits++;
    this.save.stats.hits++;
    if (this.energy <= 0 && this.mode === 'play') this.systemFailure(reason);
  }

  promptFor(n) {
    const L = this.levelDef;
    if (n.type === 'station') {
      if (n.state === 'done') return 'System restored ✓';
      if (n.state === 'offline') return 'Offline';
      if (L.type === 'multistage') return L.stages[this.ls.stage]?.title || 'Activate';
      return STATION_VERB[n.key] || 'Use console';
    }
    if (n.type === 'collect') return n.item.read ? `Re-read ${n.item.kind === 'clue' ? 'terminal' : 'evidence'}` : n.item.kind === 'clue' ? `Read terminal ${n.item.label}` : 'Examine evidence';
    if (n.type === 'bolt') return `Say hi to ${this.cfg.companionRobotName}`;
    if (n.type === 'window') return 'Look at the stars';
    if (n.type === 'archive') return 'Open the Memory Archive';
    if (n.type === 'keepsake') return `Pick up what ${this.cfg.companionRobotName} found`;
    return null;
  }

  objectiveTargets() {
    if (!this.save) return [];
    const out = [];
    for (const [key, st] of Object.entries(this.world.stationState)) if (st === 'active') out.push({ ...STATIONS[key], color: '#ffd24a' });
    for (const it of this.world.collectibles) if (!it.read) out.push({ x: it.x, y: it.y, color: it.kind === 'clue' ? '#36e2ff' : '#ff9a2e' });
    if (this.save.level === 0 && this.ls.tutorial < 2) return [];
    return out;
  }

  // ================================================================ interactions
  interact() {
    if (this.dialogue.active) { this.dialogue.advance(); return; }
    if (this.mode !== 'play') return;
    const n = this.world.near;
    if (!n) return;
    this.idle = 0;
    if (n.type === 'station') {
      if (n.state === 'active') this.openStation(n.key);
      else if (n.state === 'done') toast(this.ui, 'This system is already restored ✓');
      else { audio.sfx('locked'); toast(this.ui, 'Offline — this console wakes up later in the journey', 'warn'); }
    } else if (n.type === 'collect') this.readCollectible(n.item);
    else if (n.type === 'bolt') this.petBolt();
    else if (n.type === 'window') this.stargaze();
    else if (n.type === 'archive') this.openArchive();
    else if (n.type === 'keepsake') this.pickKeepsake(n.item);
  }

  pickKeepsake(k) {
    const s = this.save;
    s.keepsakes = s.keepsakes || [];
    if (!s.keepsakes.includes(k.id)) s.keepsakes.push(k.id);
    k.found = true;
    audio.sfx('found');
    this.world.celebrate(1.4);
    toast(this.ui, `✨ Keepsake found: <b>${esc(k.name)}</b> (${s.keepsakes.length}/${this.world.keepsakes.length})`);
    this.world.boltSay('We make a good team, huh?', 'love', 3);
    if (s.keepsakes.length >= 6) this.achieve('treasure');
    this.persist();
  }

  readCollectible(item) {
    const ls = this.ls;
    const fresh = !ls.collected.includes(item.id);
    if (fresh) { ls.collected.push(item.id); item.read = true; this.persist(); audio.sfx('pickup'); } else audio.sfx('click');
    const total = ls.prepared.collectibles.length;
    this.mode = 'overlay';
    this.world.frozen = true;
    const n = el(`<div class="screen readout in"><div class="screen-panel">
      <div class="ro-head"><span>${item.kind === 'clue' ? `TERMINAL ${esc(item.label)}` : 'EVIDENCE'} · ${esc(this.world.currentRoom?.name || '')}</span><em>${ls.collected.length}/${total}</em></div>
      <h3>${esc(item.title)}</h3>
      <pre class="ro-text">${esc(item.text)}</pre>
      <button class="menu-btn primary">Close</button></div></div>`);
    this.ui.appendChild(n);
    const done = () => { n.remove(); removeEventListener('keydown', key, true); this.mode = 'play'; this.world.frozen = false; };
    const key = (e) => { if (['Escape', 'e', 'E', 'Enter', ' '].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); done(); } };
    addEventListener('keydown', key, true); // opened from a frame, after the opening keydown finished
    n.querySelector('button').addEventListener('click', done);
    n.querySelector('button').focus();
    if (fresh && ls.collected.length === total) setTimeout(() => toast(this.ui, this.levelDef.type === 'clues' ? 'All terminals read — head to the console' : 'All evidence collected — make your accusation at Command'), 400);
  }

  /** a little conversation between the two robots */
  banter() {
    this.chat = 40 + Math.random() * 30;
    this._banter?.();
    this._banter = playBanter(this.world, this.party && Math.random() < 0.5 ? this.nextBdayBanter() : this.nextBanter(), this.cfg, () => { this._banter = null; });
  }

  petBolt() {
    const st = this.save.stats;
    st.boltPets++;
    if (st.boltPets >= 5) this.achieve('bestfriends');
    // mostly a little reaction (kiss, faint, boop…), sometimes a conversation or a sweet line
    if (st.boltPets % 3 !== 0) { this.world.react(st.boltPets % 2 ? 'bolt' : 'luna'); this.persist(); return; }
    if (!this._banter && st.boltPets % 2 === 0) { this.world.setPlayerMood('happy', 1.5); this.world.burst(this.world.bolt.x, this.world.bolt.y - 40, '255,111,181', 8, 60, true); this.banter(); this.persist(); return; }
    this.world.boltSay(BOLT_PET[st.boltPets % BOLT_PET.length], st.boltPets % 3 === 0 ? 'love' : 'happy', 3);
    this.world.setPlayerMood('happy', 1.5);
    this.world.burst(this.world.bolt.x, this.world.bolt.y - 40, '255,111,181', 8, 60, true);
    if (st.boltPets >= 5) this.achieve('bestfriends');
    this.persist();
  }

  stargaze() {
    if (this.save.level < 8) this.achieve('stargazer');
    this.world.setPlayerMood('love', 3);
    this.world.boltSay('Every one of those stars is a place we haven\'t been yet.', 'love', 4);
  }

  askHint() {
    if (this.mode !== 'play' || this.dialogue.active) return;
    if (!this.diff.hints) { this.world.boltSay('No hints on Insane — but I believe in you!', 'think', 3); return; }
    this.levelRun.hintsUsed++;
    this.idle = 0;
    const L = this.levelDef, ls = this.ls;
    let extra = '';
    if (L.type === 'clues' || L.type === 'investigation') {
      const left = this.world.collectibles.filter((c) => !c.read);
      if (left.length) {
        const rooms = [...new Set(left.map((c) => c.room || 'navigation'))].map((r) => r.charAt(0).toUpperCase() + r.slice(1));
        extra = ` Still unread: ${left.length} (${rooms.join(', ')}).`;
      }
    }
    if (L.type === 'multistage') extra = ` Next up: ${L.stages[ls.stage]?.title}.`;
    this.world.boltSay(fill(L.hint, this.cfg) + extra, 'think', 7);
  }

  // ================================================================ missions
  async openStation(key) {
    const s = this.save, L = this.levelDef, ls = this.ls;
    let puzzleName = L.puzzle, variant = 'standard', title = L.name, code = `MISSION ${pad2(L.index)}`;
    if (L.type === 'multistage') {
      const sg = L.stages[ls.stage];
      if (!sg || sg.station !== key) return;
      puzzleName = sg.puzzle; variant = sg.variant; title = sg.title; code = `THE HEART OF EVERYTHING · ${ls.stage + 1}/${L.stages.length}`;
    }
    const loader = PUZZLES[puzzleName];
    if (!loader) { toast(this.ui, `Console error: missing module ${esc(puzzleName)}`, 'warn'); return; }
    if (L.type === 'clues' && !ls.opened) {
      ls.opened = true;
      if (ls.collected.length === ls.prepared.collectibles.length) this.achieve('thorough');
    }
    this.mode = 'mission';
    this.world.frozen = true;
    this.input.clear();
    audio.setTrack('mission');
    const mod = await loader();
    this.panel = openMission({
      puzzle: mod, title, code, difficulty: s.difficulty, variant, dev: this.dev,
      data: { prepared: ls.prepared, collected: ls.collected.slice() },
      getEnergy: () => this.energy,
      damage: (n) => { this.energy = Math.max(0, this.energy - n); return this.energy; },
      onComplete: (r) => this.missionComplete(r),
      onFail: (reason, retry) => this.missionFail(reason, retry, key),
      onAbort: () => this.backToShip(),
    });
  }

  backToShip() {
    this.panel = null;
    this.mode = 'play';
    this.world.frozen = false;
    this.input.clear();
    audio.setTrack(this.save.level >= 8 ? 'final' : 'explore');
  }

  async missionFail(reason, retry, key) {
    this.panel = null;
    if (this.energy <= 0) { this.backToShip(); return this.systemFailure(reason); }
    this.backToShip();
    this.world.setBoltMood('sad', 3);
    this.world.boltSay(BOLT_FAIL[Math.floor(Math.random() * BOLT_FAIL.length)], 'sad', 3.5);
    if (retry) { await wait(400); this.openStation(key); }
  }

  async missionComplete(r) {
    this.panel = null;
    const run = this.levelRun, L = this.levelDef, ls = this.ls;
    run.mistakes += r.mistakes; run.hintsUsed += r.hintsUsed; run.results.push(r);
    if (r.mistakes === 0 && r.hintsUsed === 0) this.achieve('flawless');
    if (r.timeTotal && r.timeLeft > r.timeTotal / 2) this.achieve('overclocked');
    if (L.type === 'investigation' && r.mistakes === 0) this.achieve('detective');
    if (L.type === 'multistage' && ls.stage < L.stages.length - 1) {
      ls.stage++;
      this.energy = Math.min(100, this.energy + this.diff.stageRefill);
      this.persist();
      this.refreshWorld();
      this.backToShip();
      audio.sfx('powerup');
      this.world.burst(1150, 1440, '255,111,181', 40, 220);
      this.world.boltSay(`Stage ${ls.stage} done! ${L.stages[ls.stage].title} is glowing — go!`, 'happy', 4);
      return;
    }
    await this.levelComplete();
  }

  async levelComplete() {
    const s = this.save, i = s.level, L = LEVELS[i], run = this.levelRun;
    this.mode = 'story';
    this.world.frozen = true;
    audio.setTrack('explore');
    const last = run.results[run.results.length - 1] || {};
    const timeTotal = run.results.reduce((a, r) => a + (r.timeTotal || 0), 0);
    const timeLeft = run.results.reduce((a, r) => a + (r.timeLeft || 0), 0);
    const bonus = {};
    run.results.forEach((r, k) => Object.entries(r.bonus || {}).forEach(([id, b]) => { bonus[`${k}-${id}`] = b; }));
    const sc = scoreLevel({ timeTotal, timeLeft, seconds: run.seconds, mistakes: run.mistakes, hintsUsed: run.hintsUsed, hits: run.hits, restarts: run.restarts, bonus }, s.difficulty);
    const result = { score: sc.score, raw: sc.raw, rating: sc.rating, seconds: run.seconds, mistakes: run.mistakes, hintsUsed: run.hintsUsed, hits: run.hits, restarts: run.restarts, bonus };
    const prevBest = s.completed[i];
    if (!prevBest || prevBest.dev || prevBest.score < result.score) s.completed[i] = result;
    if (this.world.drones.length && run.hits === 0) this.achieve('ghost');
    if (run.restarts > 0) this.achieve('survivor');
    this.persist();

    // celebrate in the world
    this.world.celebrate(3);
    if (i === 1) { this.world.setLight('normal'); audio.sfx('powerup'); }
    if (L.done?.length) await this.say(L.done);
    this.mode = 'overlay';
    const total = Object.values(s.completed).reduce((a, r) => a + (r.score || 0), 0);
    await resultsScreen(this.ui, L, result, total);
    const fresh = memoriesFor(i);
    for (const m of fresh) if (!s.memories.includes(m)) s.memories.push(m);
    s.memories.sort((a, b) => a - b);
    this.persist();
    for (const [k, m] of fresh.entries()) {
      const unlockedCount = s.memories.filter((x) => x <= m || !fresh.includes(x)).length;
      await memoryReveal(this.ui, { index: m, memory: this.cfg.memories[m], unlockedCount, total: this.cfg.memories.length, accent: this.cfg.playerAccentColor, part: fresh.length > 1 ? [k + 1, fresh.length] : null });
    }
    if (s.memories.length >= this.cfg.memories.length) this.achieve('collector');
    if (Object.keys(s.completed).length >= LEVELS.length && Object.values(s.completed).every((c) => c.rating === 'S')) this.achieve('perfectionist');
    if (i === LEVELS.length - 1) return this.finaleSequence();
    s.level = i + 1;
    this.persist();
    await this.startLevel(i + 1, { intro: true });
  }

  async systemFailure(reason) {
    if (this.mode === 'overlay' && this._failing) return;
    this._failing = true;
    this.mode = 'overlay';
    this.world.frozen = true;
    this.world.setBoltMood('sad', 5);
    await failureScreen(this.ui, reason);
    this._failing = false;
    await this.startLevel(this.save.level, { restart: true, intro: false });
    toast(this.ui, 'Level rebooted. Energy restored.', 'warn');
  }

  /** FOREVER STARTS HERE — scenes 1-2 in the ship, then scenes 3-6 in the Finale cinematic. */
  async finaleSequence() {
    this._banter?.(); this._banter = null;
    const s = this.save, w = this.world;
    s.finished = true;
    if (s.difficulty === 'insane') this.achieve('builtdifferent');
    this.persist();
    this.refreshWorld();
    this.mode = 'story';
    w.frozen = true;
    this.hud.show(false);
    const caption = el('<div class="scene-caption"><span>SCENE 1</span><b>THE REBOOT</b></div>');
    this.ui.appendChild(caption);
    // scene 1: the reboot — the camera visits the core, the ship lights up room by room
    audio.setTrack('final');
    w.camFocus = { x: 1150, y: 1440 };
    await wait(900);
    w.rebootLights();
    audio.sfx('powerup');
    await wait(2600);
    w.camFocus = { x: 1150, y: 760 };
    await wait(2200);
    w.camFocus = { x: 1150, y: 230 };
    await wait(2400);
    // scene 2: the reunion — he rolls up to her by the window and they look at the stars
    caption.querySelector('span').textContent = 'SCENE 2';
    caption.querySelector('b').textContent = 'THE REUNION';
    caption.classList.remove('again'); void caption.offsetWidth; caption.classList.add('again');
    w.camFocus = null;
    w.teleport(1120, 200);
    w.bolt.x = 1330; w.bolt.y = 300;
    w.setPlayerMood('normal', 1);
    w.boltGoTo({ x: 1240, y: 260 }, { x: 1165, y: 206 });
    await new Promise((r) => { this._boltArrived = r; setTimeout(r, 4000); });
    w.player.face = 1; w.bolt.face = -1;
    w.setPlayerMood('love', 99); w.setBoltMood('love', 99);
    w.burst(1142, 170, '255,111,181', 30, 90, true);
    audio.sfx('unlock');
    await wait(2600);
    caption.remove();
    const veil = el('<div class="white-veil"></div>');
    this.ui.appendChild(veil);
    await wait(1200);
    // scenes 3-6
    this.mode = 'finale';
    const fin = new Finale(this.ui, this);
    veil.classList.add('fade'); setTimeout(() => veil.remove(), 1500);
    const action = await fin.run(this.cfg.memories.filter((_, k) => s.memories.includes(k)));
    if (action === 'menu') return this.showTitle();
    await this.startLevel(8, { resume: true, card: false });
    w.teleport(1150, 300);
    w.setLight('restored', true);
    audio.setTrack('final');
    toast(this.ui, 'The ship is yours to explore. Every memory lives in the Memory Archive.');
  }

  // ================================================================ overlays
  async pause() {
    if (this.mode !== 'play') return;
    this.mode = 'overlay';
    this.world.frozen = true;
    this.input.clear();
    const a = await pauseMenu(this.ui, this);
    this.mode = 'play'; this.world.frozen = false;
    if (a === 'archive') return this.openArchive();
    if (a === 'settings') { this.mode = 'overlay'; this.world.frozen = true; await settingsScreen(this.ui, this); this.mode = 'play'; this.world.frozen = false; return; }
    if (a === 'restart') {
      if (await confirmBox(this.ui, 'Restart this level?', 'Your progress inside this level will be reset (finished levels and memories are kept).', 'Restart')) {
        await this.startLevel(this.save.level, { restart: true, intro: false });
      }
      return;
    }
    if (a === 'menu') { this.persist(); this.hud.show(false); this.mapView?.close(); this.mapView = null; return this.showTitle(); }
  }

  toggleMap() {
    if (this.mapView) { this.mapView.close(); this.mapView = null; this.mode = 'play'; this.world.frozen = false; this.input.clear(); return; }
    if (this.mode !== 'play') return;
    this.mode = 'overlay';
    this.world.frozen = true;
    this.mapView = mapOverlay(this.ui, this);
    const key = (e) => {
      if (!this.mapView) { removeEventListener('keydown', key, true); return; }
      if (['m', 'M', 'Escape'].includes(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); removeEventListener('keydown', key, true); this.toggleMap(); }
    };
    addEventListener('keydown', key, true);
  }

  async openArchive(fromFinale = false) {
    const prev = this.mode;
    if (prev === 'play') { this.mode = 'overlay'; this.world.frozen = true; }
    const r = await archiveRoom(this.ui, this);
    if (prev === 'play') { this.mode = 'play'; this.world.frozen = false; this.input.clear(); }
    if (r === 'letter' && !fromFinale) {
      const fin = new Finale(this.ui, this);
      await fin.envelope(); await fin.letter(); fin.destroy();
      audio.setTrack(this.mode === 'title' ? 'menu' : this.save?.finished ? 'final' : 'explore');
    }
    return r;
  }

  updateSettings(patch) {
    Object.assign(this.settings, patch);
    audio.applySettings(this.settings);
    if (this.save) this.persist();
    else writeSave({ ...freshSave(), settings: this.settings, started: false });
  }

  eraseProgress() {
    clearSave();
    this.save = null;
    writeSave({ ...freshSave(), settings: this.settings, started: false });
    this.save = loadSave();
    this.title?.renderMenu();
  }

  achieve(id) {
    if (!this.save || this.save.achievements[id] || !ACHIEVEMENTS[id]) return;
    this.save.achievements[id] = Date.now();
    this.persist();
    audio.sfx('unlock');
    toast(this.ui, `🏆 Achievement unlocked — <b>${esc(ACHIEVEMENTS[id].name)}</b>`, 'ach');
  }

  // ================================================================ dev / testing
  devApi() {
    const g = this;
    return {
      game: g,
      // Carefree Ship hooks (tests only)
      cf: () => {
        const c = g.carefree, w = c?.world;
        return c && w ? { mode: c.mode, room: w.currentRoom?.id, near: w.near?.type, nearId: w.near?.item?.id, player: { x: w.player.x, y: w.player.y }, event: c.event?.id || null, doors: [...w.unlocked], exhibits: w.exhibits.map((e) => e.photos.length), kitten: !!w.kitten, best: { ...c.state.best }, boards: w.boards.map((b) => b.photos.length), flowers: w.flowers, reacting: w.reactor.active, bolt: { x: w.bolt.x, y: w.bolt.y, sx: (w.bolt.x - w.cam.x) * w.scale, sy: (w.bolt.y - 18 - w.cam.y) * w.scale } } : { mode: g.mode };
      },
      cfTeleport: (x, y) => g.carefree?.world.teleport(x, y),
      cfEvent: (id) => { const c = g.carefree; if (c.event) c.endEvent(true); c.startEvent(id); },
      cfEndEvent: () => g.carefree?.endEvent(false),
      state: () => ({ mode: g.mode, level: g.save?.level, energy: g.energy, memories: g.save?.memories.slice(), stage: g.save ? g.ls.stage : null, room: g.world.currentRoom?.id, near: g.world.near?.type, player: { x: g.world.player.x, y: g.world.player.y }, collected: g.save ? g.ls.collected.slice() : [], finished: g.save?.finished, keepsakes: (g.save?.keepsakes || []).slice(), revealed: g.world.keepsakes.filter((k) => k.revealed && !k.found).map((k) => ({ id: k.id, x: k.x, y: k.y })), drones: g.world.drones.length, difficulty: g.save?.difficulty, achievements: Object.keys(g.save?.achievements || {}), settings: { ...g.settings }, collectibles: g.world.collectibles.map((c) => ({ id: c.id, x: c.x, y: c.y, read: c.read })) }),
      solve: () => g.panel?.debugSolve(),
      teleport: (x, y) => g.world.teleport(x, y),
      toStation: () => {
        const k = Object.entries(g.world.stationState).find(([, v]) => v === 'active')?.[0];
        if (!k) return null;
        const s = STATIONS[k];
        const spot = [[0, 46], [0, -46], [-46, 0], [46, 0], [0, 60], [-40, 40], [40, 40]].map(([dx, dy]) => ({ x: s.x + dx, y: s.y + dy })).find((p) => g.world.col.walkable(p.x, p.y, 15));
        if (spot) g.world.teleport(spot.x, spot.y);
        return k;
      },
      damage: (n) => g.drainEnergy(n, 'Test damage'),
      shield: (sec = 30) => { g.world.player.invuln = sec; },
      openMap: () => g.toggleMap(),
      collectAll: () => { for (const it of g.world.collectibles) if (!g.ls.collected.includes(it.id)) { g.ls.collected.push(it.id); it.read = true; } g.persist(); },
      start: (l) => g.devStart(l),
    };
  }
}
