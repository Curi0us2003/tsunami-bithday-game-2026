// Reads window.BIRTHDAY (public/birthday.config.js) and fills in safe defaults,
// so a typo or a missing field in the config never breaks the game.

const DEFAULTS = {
  herName: 'Captain',
  fromName: '',
  birthdayDate: '',
  gameTitle: 'ECHOES OF US',
  gameSubtitle: 'A JOURNEY THROUGH OUR UNIVERSE',
  tagline: 'Somewhere among the stars, every memory finds its way home.',
  shipName: 'THE LITTLE UNIVERSE',
  playerRobotName: 'Luna',
  companionRobotName: 'Bolt',
  playerAccentColor: '#ff6fb5',
  music: {},
  memories: [],
  birthdayLine: "Across all the galaxies, all the stars, and all the possible universes... I'm glad I found you.",
  endingLine: 'Every universe has its own story.\nThis one is my favourite.',
  finalLetter: { title: 'Happy Birthday', message: '', signature: '', image: '' },
  credits: '',
  carefree: {
    askDate: false,
    question: 'The date we can consider the start of our romantic relationship?',
    hint: 'The day we first got intimate',
    answer: '08/09/2026',
  },
};

export const MEMORY_COUNT = 13;

const clean = (v, fallback) => (typeof v === 'string' && v.trim() ? v : fallback);
const list = (v) => (Array.isArray(v) ? v : typeof v === 'string' && v.trim() ? [v] : []).filter((x) => typeof x === 'string' && x.trim());

export function loadConfig() {
  const raw = (typeof window !== 'undefined' && window.BIRTHDAY) || {};
  const cfg = { ...DEFAULTS, ...raw };
  cfg.music = { ...(raw.music || {}) };
  cfg.finalLetter = { ...DEFAULTS.finalLetter, ...(raw.finalLetter || {}) };
  cfg.carefree = { ...DEFAULTS.carefree, ...(raw.carefree || {}) };
  cfg.finalLetter.image = clean(cfg.finalLetter.image, clean(cfg.finalLetter.photo, ''));
  const mem = Array.isArray(raw.memories) ? raw.memories : [];
  cfg.memories = Array.from({ length: MEMORY_COUNT }, (_, i) => {
    const m = mem[i] || {};
    const main = clean(m.image, clean(m.photo, ''));
    const photos = [...new Set([main, ...list(m.photos), ...list(m.gallery)].filter(Boolean))];
    return {
      title: clean(m.title, `Memory ${i + 1}`),
      mission: clean(m.mission, ''),
      date: clean(m.date, ''),
      caption: clean(m.caption, ''),
      message: clean(m.message, clean(m.text, '')),
      photos, // [main, ...gallery]
    };
  });
  // photo galleries with captions (public/gallery.config.js)
  const gal = (typeof window !== 'undefined' && window.GALLERY) || {};
  const pics = (v) => (Array.isArray(v) ? v : []).map((p) => (typeof p === 'string' ? { src: p, caption: '' } : { src: clean(p?.image, clean(p?.src, '')), caption: clean(p?.caption, '') })).filter((p) => p.src);
  cfg.herGallery = pics(gal.her);
  cfg.ourFavourites = pics(gal.ours);
  // older configs had a separate `gallery` list for the ending — keep those photos too
  cfg.extraGallery = Array.isArray(raw.gallery) ? raw.gallery.filter((g) => g && g.photo) : [];
  for (const k of ['playerRobotName', 'companionRobotName', 'herName', 'gameTitle', 'gameSubtitle', 'tagline', 'birthdayLine', 'endingLine']) cfg[k] = clean(cfg[k], DEFAULTS[k]);
  if (!/^#[0-9a-f]{3,8}$/i.test(cfg.playerAccentColor)) cfg.playerAccentColor = DEFAULTS.playerAccentColor;
  return cfg;
}

export const CFG = loadConfig();
