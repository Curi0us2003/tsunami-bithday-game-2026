// Reads window.BIRTHDAY (public/birthday.config.js) and fills in safe defaults,
// so a typo or a missing field in the config never breaks the game.

const DEFAULTS = {
  herName: 'Captain',
  fromName: '',
  birthdayDate: '',
  gameTitle: 'OPERATION: FOREVER',
  gameSubtitle: 'Some memories are worth travelling across the universe for.',
  shipName: 'THE LITTLE UNIVERSE',
  playerRobotName: 'Luna',
  companionRobotName: 'Bolt',
  playerAccentColor: '#ff6fb5',
  music: {},
  memories: [],
  finalLetter: { title: 'Happy Birthday', message: '', signature: '', photo: '' },
  gallery: [],
  credits: '',
};

export const MEMORY_COUNT = 8;

function clean(v, fallback) {
  return typeof v === 'string' && v.trim() ? v : fallback;
}

export function loadConfig() {
  const raw = (typeof window !== 'undefined' && window.BIRTHDAY) || {};
  const cfg = { ...DEFAULTS, ...raw };
  cfg.music = { ...(raw.music || {}) };
  cfg.finalLetter = { ...DEFAULTS.finalLetter, ...(raw.finalLetter || {}) };
  cfg.gallery = Array.isArray(raw.gallery) ? raw.gallery.filter((g) => g && g.photo) : [];
  const mem = Array.isArray(raw.memories) ? raw.memories : [];
  cfg.memories = Array.from({ length: MEMORY_COUNT }, (_, i) => {
    const m = mem[i] || {};
    return {
      title: clean(m.title, `Memory ${i + 1}`),
      date: clean(m.date, ''),
      photo: clean(m.photo, ''),
      caption: clean(m.caption, ''),
      message: clean(m.message, clean(m.text, '')),
    };
  });
  cfg.playerRobotName = clean(cfg.playerRobotName, DEFAULTS.playerRobotName);
  cfg.companionRobotName = clean(cfg.companionRobotName, DEFAULTS.companionRobotName);
  cfg.herName = clean(cfg.herName, DEFAULTS.herName);
  if (!/^#[0-9a-f]{3,8}$/i.test(cfg.playerAccentColor)) cfg.playerAccentColor = DEFAULTS.playerAccentColor;
  return cfg;
}

export const CFG = loadConfig();
