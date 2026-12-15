// Progress persistence (localStorage). Versioned, validated, and safe when
// storage is blocked (private windows) — the game still runs, it just won't remember.

import { unlockedMemories } from '../levels.js';

const KEY = 'operation-forever-save-v1';

export const DEFAULT_SETTINGS = { musicOn: true, sfxOn: true, musicVol: 0.7, sfxVol: 0.8, shake: true, showControls: true };

export function freshSave(difficulty = 'hard') {
  return {
    v: 1,
    started: false,
    finished: false,
    difficulty,
    level: 0,               // current level index (0..8)
    completed: {},          // { [levelIndex]: result }
    memories: [],           // unlocked memory indices
    keepsakes: [],          // hidden keepsakes picked up
    achievements: {},       // { id: timestamp }
    stats: { boltPets: 0, hits: 0, restarts: 0, observationVisited: false, playSeconds: 0 },
    levelState: {},         // per-level world state (prepared puzzles, collected clues, stage)
    settings: { ...DEFAULT_SETTINGS },
  };
}

let memory = null; // fallback when storage throws

export function loadSave() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const s = JSON.parse(raw);
    if (!s || s.v !== 1 || typeof s.level !== 'number') return null;
    const base = freshSave(s.difficulty);
    return {
      ...base, ...s,
      stats: { ...base.stats, ...(s.stats || {}) },
      settings: { ...DEFAULT_SETTINGS, ...(s.settings || {}) },
      memories: unlockedMemories(s), // derived from progress (also migrates older saves)
      keepsakes: Array.isArray(s.keepsakes) ? s.keepsakes : [],
      completed: s.completed || {},
      achievements: s.achievements || {},
      levelState: s.levelState || {},
    };
  } catch (e) {
    return memory ? JSON.parse(JSON.stringify(memory)) : null;
  }
}

export function writeSave(s) {
  memory = s;
  try { localStorage.setItem(KEY, JSON.stringify(s)); return true; } catch (e) { return false; }
}

export function clearSave() {
  memory = null;
  try { localStorage.removeItem(KEY); } catch (e) { /* ignore */ }
}

/** Settings survive "New game" — read them even without a save. */
export function loadSettings() {
  const s = loadSave();
  return { ...DEFAULT_SETTINGS, ...(s?.settings || {}) };
}
