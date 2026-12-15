// Original, fully synthesized audio: ship ambience, generative music per game state,
// and every sound effect. Music and SFX have independent buses, volumes and mutes.
// Optional: config `music.{menu,explore,mission,final}` can point at your own files.

const NOTE = (m) => 440 * Math.pow(2, (m - 69) / 12);

const TRACKS = {
  // slow, wondering pads under a sparse twinkle
  menu: {
    bpm: 66,
    chords: [[50, 'min9'], [46, 'maj7'], [43, 'maj9'], [45, 'sus']],
    steps: 16,
    play(step, chord, add) {
      if (step === 0) add('pad', chord.notes.map((n) => n + 12), 4.6, 0.05);
      if (step === 0) add('bass', [chord.root - 12], 3.8, 0.14);
      if (step % 4 === 2) add('bell', [chord.notes[(step / 4 + 2) % chord.notes.length | 0] + 24], 1.4, 0.035);
    },
  },
  // exploring the ship: pulse + soft arpeggio
  explore: {
    bpm: 84,
    chords: [[45, 'min7'], [41, 'maj7'], [43, 'add9'], [40, 'min7']],
    steps: 16,
    play(step, chord, add) {
      if (step === 0) add('pad', chord.notes.map((n) => n + 12), 2.8, 0.035);
      if (step % 8 === 0) add('bass', [chord.root - 12], 1.2, 0.13);
      if (step % 2 === 0) add('arp', [chord.notes[(step / 2) % chord.notes.length] + 24], 0.28, 0.028);
      if (step % 4 === 2) add('tick', [0], 0.05, 0.012);
    },
  },
  // inside a mission: tighter, tense, minor
  mission: {
    bpm: 112,
    chords: [[45, 'min'], [45, 'min'], [41, 'maj'], [44, 'dim']],
    steps: 16,
    play(step, chord, add) {
      if (step === 0) add('pad', chord.notes.map((n) => n + 12), 2.1, 0.03);
      if (step % 4 === 0) add('bass', [chord.root - 12], 0.25, 0.16);
      if (step % 4 === 3) add('bass', [chord.root - 12], 0.12, 0.08);
      if ([0, 3, 6, 10, 12].includes(step)) add('arp', [chord.notes[step % chord.notes.length] + 24], 0.16, 0.03);
      if (step % 2 === 1) add('tick', [0], 0.03, 0.01);
    },
  },
  // the restored ship: warm, major, a little melody
  final: {
    bpm: 76,
    chords: [[48, 'maj9'], [45, 'min9'], [41, 'maj7'], [43, 'add9']],
    steps: 16,
    melody: [76, 79, 81, 79, 76, 74, 72, 74, 76, 79, 84, 83, 81, 79, 76, 79],
    play(step, chord, add, bar) {
      if (step === 0) add('pad', chord.notes.map((n) => n + 12), 3.6, 0.045);
      if (step % 8 === 0) add('bass', [chord.root - 12], 1.8, 0.13);
      if (step % 2 === 0) add('arp', [chord.notes[(step / 2) % chord.notes.length] + 24], 0.4, 0.022);
      if (step % 4 === 0) add('bell', [this.melody[(bar * 4 + step / 4) % this.melody.length]], 1.1, 0.05);
    },
  },
};

const CHORD = {
  maj: [0, 4, 7], min: [0, 3, 7], dim: [0, 3, 6], sus: [0, 5, 7, 10],
  maj7: [0, 4, 7, 11], min7: [0, 3, 7, 10], add9: [0, 4, 7, 14],
  maj9: [0, 4, 7, 11, 14], min9: [0, 3, 7, 10, 14],
};

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.settings = { musicOn: true, sfxOn: true, musicVol: 0.7, sfxVol: 0.8 };
    this.track = null;
    this.pendingTrack = 'menu';
    this.fileTracks = {};
    this.lastSfx = {};
  }

  /** Must be called from a user gesture (click / key). Safe to call repeatedly. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    this.master = c.createGain(); this.master.gain.value = 0.9;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 4;
    this.master.connect(comp).connect(c.destination);

    this.musicBus = c.createGain();
    this.sfxBus = c.createGain();
    this.musicBus.connect(this.master);
    this.sfxBus.connect(this.master);

    // spacey feedback delay on the music
    const delay = c.createDelay(1.0); delay.delayTime.value = 0.36;
    const fb = c.createGain(); fb.gain.value = 0.32;
    const wet = c.createGain(); wet.gain.value = 0.3;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
    this.musicIn = c.createGain();
    this.musicIn.connect(this.musicBus);
    this.musicIn.connect(delay); delay.connect(lp).connect(fb).connect(delay); lp.connect(wet).connect(this.musicBus);

    this.noiseBuf = this._noise(2);
    this._startAmbience();
    this.applySettings();
    this._scheduler = setInterval(() => this._tick(), 25);
    this.setTrack(this.pendingTrack, true);
  }

  applySettings(s) {
    if (s) Object.assign(this.settings, s);
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.musicBus.gain.setTargetAtTime(this.settings.musicOn ? this.settings.musicVol : 0, t, 0.08);
    this.sfxBus.gain.setTargetAtTime(this.settings.sfxOn ? this.settings.sfxVol : 0, t, 0.05);
    for (const el of Object.values(this.fileTracks)) el.volume = this.settings.musicOn ? this.settings.musicVol : 0;
  }

  /** Optional user-supplied music files: { menu, explore, mission, final } URLs */
  setMusicFiles(files = {}) {
    for (const [k, url] of Object.entries(files)) {
      if (!url) continue;
      const el = new Audio(url);
      el.loop = true; el.preload = 'auto';
      el.addEventListener('error', () => { delete this.fileTracks[k]; });
      this.fileTracks[k] = el;
    }
  }

  setTrack(name) {
    this.pendingTrack = name;
    if (!this.ctx) return;
    if (this.track && this.track.name === name) return;
    for (const [k, el] of Object.entries(this.fileTracks)) if (k !== name) el.pause();
    if (this.fileTracks[name]) {
      const el = this.fileTracks[name];
      el.volume = this.settings.musicOn ? this.settings.musicVol : 0;
      el.currentTime = 0; el.play().catch(() => {});
      this.track = { name, file: true };
      return;
    }
    const def = TRACKS[name];
    if (!def) { this.track = null; return; }
    const startAt = this.ctx.currentTime + 0.1;
    this.track = { name, def, step: 0, bar: 0, next: startAt };
  }

  _chord(def, bar) {
    const [root, type] = def.chords[bar % def.chords.length];
    return { root, notes: CHORD[type].map((i) => root + i) };
  }

  _tick() {
    const tr = this.track;
    if (!tr || tr.file || !this.ctx) return;
    const c = this.ctx, horizon = c.currentTime + 0.15;
    const stepDur = 60 / tr.def.bpm / 4;
    while (tr.next < horizon) {
      const chord = this._chord(tr.def, tr.bar);
      tr.def.play(tr.step, chord, (inst, notes, dur, vel) => this._voice(inst, notes, tr.next, dur, vel), tr.bar);
      tr.next += stepDur;
      tr.step++;
      if (tr.step >= tr.def.steps) { tr.step = 0; tr.bar++; }
    }
  }

  _voice(inst, notes, t, dur, vel) {
    const c = this.ctx;
    for (const n of notes) {
      const g = c.createGain();
      g.connect(this.musicIn);
      if (inst === 'pad') {
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; f.Q.value = 0.5;
        f.connect(g);
        for (const det of [-7, 7]) {
          const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = NOTE(n); o.detune.value = det;
          o.connect(f); o.start(t); o.stop(t + dur + 1.2);
        }
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(vel, t + dur * 0.35);
        g.gain.linearRampToValueAtTime(0.0001, t + dur + 1.1);
      } else if (inst === 'bass') {
        const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = NOTE(n);
        o.connect(g); o.start(t); o.stop(t + dur + 0.1);
        g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      } else if (inst === 'arp') {
        const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = NOTE(n);
        o.connect(g); o.start(t); o.stop(t + dur + 0.05);
        g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      } else if (inst === 'bell') {
        for (const [mul, v] of [[1, 1], [2.76, 0.3], [5.4, 0.12]]) {
          const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = NOTE(n) * mul;
          const gg = c.createGain(); gg.gain.setValueAtTime(vel * v, t); gg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
          o.connect(gg).connect(this.musicIn); o.start(t); o.stop(t + dur + 0.05);
        }
      } else if (inst === 'tick') {
        const s = c.createBufferSource(); s.buffer = this.noiseBuf;
        const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 7000;
        s.connect(f).connect(g); s.start(t, Math.random()); s.stop(t + 0.05);
        g.gain.setValueAtTime(vel, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.04);
      }
    }
  }

  _noise(sec) {
    const c = this.ctx, b = c.createBuffer(1, c.sampleRate * sec, c.sampleRate), d = b.getChannelData(0);
    let last = 0;
    for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5 + w * 0.02; }
    return b;
  }

  _startAmbience() {
    const c = this.ctx;
    const s = c.createBufferSource(); s.buffer = this.noiseBuf; s.loop = true;
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 220;
    const g = c.createGain(); g.gain.value = 0.22;
    const lfo = c.createOscillator(); lfo.frequency.value = 0.07;
    const lfoG = c.createGain(); lfoG.gain.value = 90;
    lfo.connect(lfoG).connect(f.frequency); lfo.start();
    s.connect(f).connect(g).connect(this.sfxBus); s.start();
    const hum = c.createOscillator(); hum.type = 'sine'; hum.frequency.value = 55;
    const hg = c.createGain(); hg.gain.value = 0.025;
    hum.connect(hg).connect(this.sfxBus); hum.start();
    this.ambience = g;
    // Luna's hover hum: always running, volume follows her speed (setHover)
    const ho = c.createOscillator(); ho.type = 'triangle'; ho.frequency.value = 150;
    const ho2 = c.createOscillator(); ho2.type = 'sine'; ho2.frequency.value = 301;
    const hf = c.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 900;
    this.hoverGain = c.createGain(); this.hoverGain.gain.value = 0;
    ho.connect(hf); ho2.connect(hf); hf.connect(this.hoverGain).connect(this.sfxBus);
    ho.start(); ho2.start();
    this.hoverOsc = ho;
  }

  /** 0..1 — Luna's movement speed drives a soft hover hum */
  setHover(v) {
    if (!this.ctx || !this.hoverGain) return;
    const t = this.ctx.currentTime;
    this.hoverGain.gain.setTargetAtTime(0.035 * v, t, 0.08);
    this.hoverOsc.frequency.setTargetAtTime(150 + v * 40, t, 0.1);
  }

  setAmbience(level = 1) { if (this.ctx) this.ambience.gain.setTargetAtTime(0.22 * level, this.ctx.currentTime, 0.5); }

  /** One-shot sound effects. Names are part of the mission contract. */
  sfx(name, opts = {}) {
    const c = this.ctx;
    if (!c) return;
    const now = c.currentTime;
    if (this.lastSfx[name] && now - this.lastSfx[name] < 0.03) return; // de-dupe bursts
    this.lastSfx[name] = now;
    const tone = (freq, dur, type = 'sine', vol = 0.2, at = 0, glideTo) => {
      const o = c.createOscillator(), g = c.createGain();
      o.type = type; o.frequency.setValueAtTime(freq, now + at);
      if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, now + at + dur);
      g.gain.setValueAtTime(0.0001, now + at);
      g.gain.exponentialRampToValueAtTime(vol, now + at + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
      o.connect(g).connect(this.sfxBus); o.start(now + at); o.stop(now + at + dur + 0.02);
    };
    const noise = (dur, freq = 2000, type = 'bandpass', vol = 0.3, at = 0, q = 1) => {
      const s = c.createBufferSource(); s.buffer = this.noiseBuf;
      const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = c.createGain();
      g.gain.setValueAtTime(vol, now + at); g.gain.exponentialRampToValueAtTime(0.0001, now + at + dur);
      s.connect(f).connect(g).connect(this.sfxBus); s.start(now + at, Math.random()); s.stop(now + at + dur + 0.02);
    };
    const p = opts.pitch || 1;
    switch (name) {
      case 'click': tone(1400 * p, 0.04, 'square', 0.05); break;
      case 'note': { const f = 440 * 2 ** (((opts.midi ?? 69) - 69) / 12); tone(f, opts.dur || 0.38, 'triangle', 0.16); tone(f * 2, (opts.dur || 0.38) * 0.6, 'sine', 0.04); break; }
      case 'hover': tone(2200 * p, 0.025, 'sine', 0.025); break;
      case 'type': tone(900 + Math.random() * 500, 0.03, 'square', 0.035); break;
      case 'tick': tone(1800, 0.03, 'sine', 0.06); break;
      case 'rotate': tone(700 * p, 0.05, 'triangle', 0.08, 0, 1000 * p); noise(0.05, 3000, 'highpass', 0.05); break;
      case 'good': tone(880 * p, 0.09, 'triangle', 0.14); tone(1320 * p, 0.12, 'triangle', 0.1, 0.06); break;
      case 'bad': tone(180, 0.22, 'square', 0.08, 0, 110); noise(0.12, 300, 'lowpass', 0.15); break;
      case 'alarm': [0, 0.16, 0.32].forEach((d, i) => tone(i % 2 ? 620 : 880, 0.13, 'square', 0.06, d)); break;
      case 'powerup': tone(220, 0.45, 'sawtooth', 0.08, 0, 880); tone(330, 0.45, 'triangle', 0.08, 0.05, 1320); break;
      case 'powerdown': tone(660, 0.5, 'sawtooth', 0.07, 0, 90); break;
      case 'zap': noise(0.18, 4000, 'bandpass', 0.35, 0, 3); tone(1600, 0.12, 'sawtooth', 0.06, 0, 200); break;
      case 'hit': noise(0.3, 500, 'lowpass', 0.45); tone(120, 0.25, 'sine', 0.25, 0, 50); break;
      case 'pickup': tone(988, 0.07, 'square', 0.06); tone(1319, 0.12, 'square', 0.06, 0.06); break;
      case 'checkpoint': [523, 659, 784].forEach((f, i) => tone(f, 0.18, 'triangle', 0.1, i * 0.07)); break;
      case 'door': noise(0.55, 600, 'lowpass', 0.22); tone(90, 0.5, 'sawtooth', 0.04, 0, 60); noise(0.08, 2500, 'bandpass', 0.15, 0.5); break;
      case 'locked': tone(240, 0.12, 'square', 0.07); tone(200, 0.16, 'square', 0.07, 0.12); break;
      case 'whoosh': noise(0.45, 900, 'bandpass', 0.25, 0, 0.7); break;
      case 'scan': tone(400, 0.6, 'sine', 0.05, 0, 1600); break;
      case 'start': [392, 523, 659, 784].forEach((f, i) => tone(f, 0.16, 'square', 0.05, i * 0.06)); noise(0.3, 3000, 'highpass', 0.05); break;
      case 'success': [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.38, 'triangle', 0.11, i * 0.09)); break;
      case 'fail': [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'sawtooth', 0.06, i * 0.13)); break;
      case 'unlock': [784, 988, 1175, 1568, 1976].forEach((f, i) => tone(f, 0.9, 'sine', 0.06, i * 0.11)); noise(1.2, 6000, 'highpass', 0.03, 0.1); break;
      case 'heartbeat': tone(62, 0.12, 'sine', 0.35); tone(55, 0.1, 'sine', 0.28, 0.15); break;
      case 'bolt': { // happy robot chirps
        const base = 600 + Math.random() * 300;
        [0, 0.07, 0.14].forEach((d, i) => tone(base * (1 + i * 0.25 * (Math.random() > 0.5 ? 1 : -0.6)), 0.06, 'square', 0.045, d));
        break;
      }
      case 'boltSad': tone(500, 0.35, 'square', 0.04, 0, 260); break;
      case 'luna': tone(1200, 0.12, 'sine', 0.06, 0, 1700); tone(1700, 0.1, 'sine', 0.05, 0.1, 1400); break;
      case 'hum': tone(110, 0.8, 'sine', 0.05); tone(220, 0.6, 'triangle', 0.025, 0.05); break;
      case 'track': noise(0.03, 1800, 'bandpass', 0.05, 0, 4); break;
      case 'found': [1319, 1568, 2093].forEach((f, i) => tone(f, 0.25, 'sine', 0.06, i * 0.08)); break;
      default: tone(1000, 0.05, 'sine', 0.04);
    }
  }
}

export const audio = new AudioEngine();

