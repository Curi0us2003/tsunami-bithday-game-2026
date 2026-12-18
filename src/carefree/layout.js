// THE CAREFREE SHIP — a bigger, objective-free ship to wander. Games in the four corners,
// photo "Hall of Fame" walls in the corridors. Every door is open (the only lock is the photo puzzle at the entrance).
//
//  [Pixel Arcade]🎮 ——— [Greenhouse] —— [Stargazer Dome] ——— [Starlight Lounge]🎮
//        |                    |                 |                    |
//  [Cozy Quarters] ——— [          Grand Atrium           ] ——— [Snack Galley]
//        |                    |                 |                    |
//  [Bubble Bay]🎮 ——— [Reactor Room] —— [Library Nook] ——— [Music Deck]🎮
//        |                    |                 |                    |
//  [Hamster Habitat] ——— [        Hall of Fame (every memory)       ] ——— [Holo Cinema]
import { rr } from '../entities/sprites.js';

const TAU = Math.PI * 2;
const C = [200, 1100, 2000, 2900];   // column x
const R = [150, 950, 1750, 2550];    // row y
const RW = 520, RH = 420;

export const ROOMS = [
  { id: 'arcade', name: 'Pixel Arcade', x: C[0], y: R[0], w: RW, h: RH, base: '#2c2450', tile: '#352b60', lamp: '200,140,255' },
  { id: 'greenhouse', name: 'Greenhouse', x: C[1], y: R[0], w: RW, h: RH, base: '#24443a', tile: '#2b5045', lamp: '150,255,190', window: true },
  { id: 'dome', name: 'Stargazer Dome', x: C[2], y: R[0], w: RW, h: RH, base: '#232a4a', tile: '#2a3256', lamp: '170,190,255', window: true },
  { id: 'lounge', name: 'Starlight Lounge', x: C[3], y: R[0], w: RW, h: RH, base: '#3a2742', tile: '#452e4e', lamp: '255,160,210', window: true },
  { id: 'quarters', name: 'Cozy Quarters', x: C[0], y: R[1], w: RW, h: RH, base: '#3d3040', tile: '#47384b', lamp: '255,200,170' },
  { id: 'atrium', name: 'Grand Atrium', x: C[1], y: R[1], w: C[2] + RW - C[1], h: RH, base: '#2c3450', tile: '#343d5c', lamp: '190,210,255' },
  { id: 'galley', name: 'Snack Galley', x: C[3], y: R[1], w: RW, h: RH, base: '#45392c', tile: '#514233', lamp: '255,210,140' },
  { id: 'bubble', name: 'Bubble Bay', x: C[0], y: R[2], w: RW, h: RH, base: '#223e4c', tile: '#284959', lamp: '120,220,255' },
  { id: 'reactor', name: 'Reactor Room', x: C[1], y: R[2], w: RW, h: RH, base: '#2b3a2e', tile: '#334535', lamp: '140,255,150' },
  { id: 'library', name: 'Library Nook', x: C[2], y: R[2], w: RW, h: RH, base: '#3e3228', tile: '#4a3b2f', lamp: '255,200,140' },
  { id: 'music', name: 'Music Deck', x: C[3], y: R[2], w: RW, h: RH, base: '#2f2348', tile: '#3a2b58', lamp: '255,120,220' },
  { id: 'hamsters', name: 'Hamster Habitat', x: C[0], y: R[3], w: RW, h: RH, base: '#4a3b2a', tile: '#56452f', lamp: '255,210,150' },
  { id: 'fame', name: 'Hall of Fame', x: C[1], y: R[3], w: C[2] + RW - C[1], h: 700, base: '#3a2232', tile: '#44283a', lamp: '255,200,150' },
  { id: 'cinema', name: 'Holo Cinema', x: C[3], y: R[3], w: RW, h: RH, base: '#1c1626', tile: '#231b30', lamp: '180,140,255' },
];

// halls (`lock` = an optional door-puzzle type; none are used — every door is open)
const H = (id, x, y, w, h, lock = null) => ({ id, x, y, w, h, lock });
const hy = (row) => R[row] + 160, vx = (col) => C[col] + 210;
export const HALLS = [
  H('h_arc_grn', C[0] + RW, hy(0), C[1] - C[0] - RW, 100),
  H('h_grn_dome', C[1] + RW, hy(0), C[2] - C[1] - RW, 100),
  H('h_dome_lng', C[2] + RW, hy(0), C[3] - C[2] - RW, 100),
  H('h_qtr_atr', C[0] + RW, hy(1), C[1] - C[0] - RW, 100),
  H('h_atr_gal', C[2] + RW, hy(1), C[3] - C[2] - RW, 100),
  H('h_bub_rea', C[0] + RW, hy(2), C[1] - C[0] - RW, 100),
  H('h_rea_lib', C[1] + RW, hy(2), C[2] - C[1] - RW, 100),
  H('h_lib_mus', C[2] + RW, hy(2), C[3] - C[2] - RW, 100),
  H('v_arc_qtr', vx(0), R[0] + RH, 100, R[1] - R[0] - RH),
  H('v_qtr_bub', vx(0), R[1] + RH, 100, R[2] - R[1] - RH),
  H('v_grn_atr', vx(1), R[0] + RH, 100, R[1] - R[0] - RH),
  H('v_dome_atr', vx(2), R[0] + RH, 100, R[1] - R[0] - RH),
  H('v_atr_rea', vx(1), R[1] + RH, 100, R[2] - R[1] - RH),
  H('v_atr_lib', vx(2), R[1] + RH, 100, R[2] - R[1] - RH),
  H('v_lng_gal', vx(3), R[0] + RH, 100, R[1] - R[0] - RH),
  H('v_gal_mus', vx(3), R[1] + RH, 100, R[2] - R[1] - RH),
  H('v_bub_ham', vx(0), R[2] + RH, 100, R[3] - R[2] - RH),
  H('v_rea_fame', vx(1), R[2] + RH, 100, R[3] - R[2] - RH),
  H('v_lib_fame', vx(2), R[2] + RH, 100, R[3] - R[2] - RH),
  H('v_mus_cin', vx(3), R[2] + RH, 100, R[3] - R[2] - RH),
  H('h_ham_fame', C[0] + RW, R[3] + 80, C[1] - C[0] - RW, 100),
  H('h_fame_cin', C[2] + RW, R[3] + 80, C[3] - C[2] - RW, 100),
];

export const DOORS = HALLS.map((h) => {
  const horiz = h.w > h.h;
  const base = { id: h.id, hall: h, horiz, lock: h.lock, cx: h.x + h.w / 2, cy: h.y + h.h / 2 };
  return horiz ? { ...base, x: h.x + h.w / 2 - 7, y: h.y, w: 14, h: h.h } : { ...base, x: h.x, y: h.y + h.h / 2 - 7, w: h.w, h: 14 };
});

export const WALK = [...ROOMS, ...HALLS];

const room = (id) => ROOMS.find((r) => r.id === id);
const at = (id, dx, dy) => { const r = room(id); return { x: r.x + dx, y: r.y + dy }; };

// arcade cabinets in the four corners (solid props + a play spot in front)
export const GAMES = [
  { id: 'catcher', name: 'Star Catcher', room: 'arcade', color: '#7b3fd1', ...at('arcade', 230, 14) },
  { id: 'match', name: 'Photo Match', room: 'lounge', color: '#c2357a', ...at('lounge', 400, 14) },
  { id: 'whack', name: 'Whack-a-Glitch', room: 'bubble', color: '#1f8fb8', ...at('bubble', 40, 14) },
  { id: 'simon', name: 'Bolt Says', room: 'music', color: '#d1792b', ...at('music', 400, 14) },
  { id: 'quiz', name: 'Memory Quiz', room: 'arcade', color: '#2b6fd1', ...at('arcade', 110, 14) },
];

export const PROPS = [
  // rugs first (flat, walk-over)
  { k: 'rug', ghost: true, ...at('arcade', 120, 190), w: 280, h: 150, color: 'rgba(143,123,255,.12)' },
  { k: 'rug', ghost: true, ...at('lounge', 110, 190), w: 300, h: 160, color: 'rgba(255,111,181,.12)' },
  { k: 'rug', ghost: true, ...at('quarters', 70, 230), w: 220, h: 140, color: 'rgba(255,200,140,.1)' },
  { k: 'rug', ghost: true, ...at('library', 140, 190), w: 240, h: 150, color: 'rgba(255,170,90,.1)' },
  // arcade
  ...GAMES.map((g) => ({ k: 'arcade', x: g.x, y: g.y, w: 60, h: 78, color: g.color })),
  { k: 'claw', ...at('arcade', 350, 14), w: 60, h: 78 },
  { k: 'plant', ...at('arcade', 470, 380), r: 16, flower: true },
  // greenhouse
  ...[[70, 90], [150, 90], [370, 90], [450, 90], [70, 330], [450, 330], [330, 150]].map(([dx, dy], i) => ({ k: 'plant', ...at('greenhouse', dx, dy), r: 18 + (i % 3) * 3, flower: i % 2 === 0 })),
  // dome
  { k: 'bench', ...at('dome', 70, 120), w: 120, h: 28 }, { k: 'bench', ...at('dome', 330, 120), w: 120, h: 28 },
  { k: 'telescope', ...at('dome', 260, 60), r: 22 },
  // lounge
  { k: 'sofa', ...at('lounge', 60, 60), w: 130, h: 46 }, { k: 'sofa', ...at('lounge', 200, 60), w: 130, h: 46, color: '#6a4bb0' },
  { k: 'plant', ...at('lounge', 480, 380), r: 16, flower: true }, { k: 'plant', ...at('lounge', 40, 380), r: 16 },
  // quarters
  { k: 'bed', ...at('quarters', 60, 40), w: 110, h: 52 }, { k: 'bed', ...at('quarters', 340, 40), w: 110, h: 52 },
  { k: 'sofa', ...at('quarters', 330, 330), w: 140, h: 44, color: '#3f7a8a' },
  { k: 'plant', ...at('quarters', 470, 60), r: 15, flower: true },
  // atrium
  { k: 'holotable', ...at('atrium', 710, 210), r: 58 },
  { k: 'plant', ...at('atrium', 40, 380), r: 18, flower: true }, { k: 'plant', ...at('atrium', 1380, 380), r: 18, flower: true },
  { k: 'bench', ...at('atrium', 380, 340), w: 110, h: 26 }, { k: 'bench', ...at('atrium', 930, 340), w: 110, h: 26 },
  // galley
  { k: 'vending', ...at('galley', 60, 14), w: 50, h: 76 }, { k: 'vending', ...at('galley', 130, 14), w: 50, h: 76 },
  { k: 'console', ...at('galley', 330, 20), w: 130, h: 34 },
  { k: 'sofa', ...at('galley', 330, 330), w: 140, h: 44, color: '#b0703f' },
  // bubble bay
  { k: 'plant', ...at('bubble', 470, 60), r: 16 },
  // reactor
  { k: 'reactor', ...at('reactor', 260, 210), r: 62 },
  { k: 'generator', ...at('reactor', 30, 330), w: 100, h: 56 }, { k: 'generator', ...at('reactor', 390, 330), w: 100, h: 56 },
  // library
  { k: 'bookshelf', ...at('library', 30, 14), w: 150, h: 54 }, { k: 'bookshelf', ...at('library', 340, 14), w: 150, h: 54 },
  { k: 'bookshelf', ...at('library', 30, 340), w: 120, h: 52 },
  { k: 'sofa', ...at('library', 340, 340), w: 140, h: 44, color: '#7a5a3f' },
  // music deck
  { k: 'jukebox', ...at('music', 60, 14), w: 66, h: 84 },
  { k: 'piano', ...at('music', 190, 340), w: 140, h: 52 },
  { k: 'plant', ...at('music', 470, 380), r: 16, flower: true },
  // atrium extras
  { k: 'fountain', ...at('atrium', 300, 220), r: 46 },
  { k: 'booth', ...at('atrium', 1250, 14), w: 70, h: 80 },
  // galley stove
  { k: 'stove', ...at('galley', 250, 330), w: 70, h: 44 },
  // hamster habitat
  { k: 'habitat', ...at('hamsters', 60, 210), w: 280, h: 110 },
  { k: 'plant', ...at('hamsters', 470, 380), r: 16, flower: true }, { k: 'plant', ...at('hamsters', 40, 380), r: 15 },
  // cinema seats + popcorn machine
  { k: 'seats', ...at('cinema', 90, 210), w: 340, h: 30 }, { k: 'seats', ...at('cinema', 90, 290), w: 340, h: 30 },
  { k: 'popcorn', ...at('cinema', 455, 190), w: 44, h: 60 },
];

// things to poke at (besides games, doors and photo walls)
export const SPOTS = [
  { id: 'water', type: 'water', label: 'Water the plants', ...at('greenhouse', 260, 220), r: 90 },
  { id: 'stars', type: 'stars', label: 'Look at the stars', ...at('dome', 260, 100), r: 120 },
  { id: 'nap', type: 'nap', label: 'Take a little nap', ...at('quarters', 115, 115), r: 70 },
  { id: 'snack', type: 'snack', label: 'Get a snack', ...at('galley', 115, 120), r: 70 },
  { id: 'book', type: 'book', label: 'Read a book', ...at('library', 260, 100), r: 90 },
  { id: 'jukebox', type: 'jukebox', label: 'Start the jukebox', ...at('music', 93, 125), r: 70 },
  { id: 'piano', type: 'piano', label: 'Play the piano', ...at('music', 260, 320), r: 70 },
  { id: 'reactor', type: 'reactor', label: 'Check the reactor', ...at('reactor', 260, 300), r: 90 },
  { id: 'directory', type: 'directory', label: 'Ship directory (map)', ...at('atrium', 710, 300), r: 80 },
  { id: 'telescope', label: 'Find a constellation', ...at('dome', 260, 110), r: 55 },
  { id: 'fountain', label: 'Toss a coin & make a wish', ...at('atrium', 300, 300), r: 70 },
  { id: 'booth', label: 'Take a photo-booth picture', ...at('atrium', 1285, 125), r: 60 },
  { id: 'hideseek', label: 'Play hide & seek with Bolt', ...at('atrium', 1080, 230), r: 70 },
  { id: 'cook', label: 'Cook something', ...at('galley', 285, 300), r: 60 },
  { id: 'fortune', label: 'Open a fortune cookie', ...at('galley', 395, 90), r: 60 },
  { id: 'pillow', label: 'Pillow fight!', ...at('quarters', 395, 115), r: 70 },
  { id: 'diary', label: 'Write in our diary', ...at('library', 410, 300), r: 60 },
  { id: 'blow', label: 'Blow some bubbles', ...at('bubble', 300, 250), r: 80 },
  { id: 'seed', label: 'Plant a seed', ...at('greenhouse', 110, 220), r: 60 },
  { id: 'dance', label: 'Dance on the light floor', ...at('music', 270, 200), r: 60 },
  { id: 'cuddle', label: 'Sit together on the sofa', ...at('lounge', 195, 130), r: 70 },
  { id: 'claw', label: 'Try the claw machine', ...at('arcade', 380, 122), r: 50 },
  { id: 'feed', label: 'Feed Rio & Riri', ...at('hamsters', 290, 375), r: 70 },
  { id: 'pethams', label: 'Pet the hamsters', ...at('hamsters', 130, 375), r: 60 },
  { id: 'movie', label: 'Watch our movie', ...at('cinema', 260, 360), r: 70 },
  { id: 'popcorn', label: 'Grab popcorn', ...at('cinema', 477, 290), r: 45 },
];

// photo walls: `span` of back wall the frames can use (1-3 photos are hung at random)
export const EXHIBITS = [
  ...HALLS.filter((h) => h.w > h.h).map((h) => ({ id: 'ex-' + h.id, x: h.x + h.w / 2, y: h.y, span: h.w - 120 })),
  // (kept clear of doorways and windows)
  { id: 'ex-atr-1', x: C[1] + 500, y: R[1], span: 300 },
  { id: 'ex-atr-2', x: C[1] + 920, y: R[1], span: 300 },
  { id: 'ex-lib', x: C[2] + 105, y: R[2], span: 130 },
  { id: 'ex-qtr', x: C[0] + 110, y: R[1], span: 160 },
  { id: 'ex-bub', x: C[0] + 400, y: R[2], span: 140 },
];

// Hall of Fame: one free-standing board per memory (all of its photos), in 3 rows
export const BOARDS = (() => {
  const f = ROOMS.find((r) => r.id === 'fame'), out = [];
  const rows = [[5, 210], [4, 400], [4, 590]];
  let m = 0;
  for (const [n, dy] of rows) for (let k = 0; k < n; k++) out.push({ memory: m++, x: f.x + f.w * (k + 0.5) / n, y: f.y + dy, w: 230 });
  return out;
})();

export const SPAWN = at('atrium', 710, 330);

export const WORLD = (() => {
  let w = 0, h = 0;
  for (const r of WALK) { w = Math.max(w, r.x + r.w); h = Math.max(h, r.y + r.h); }
  return { w: w + 100, h: h + 100 };
})();

export const roomAt = (x, y) => ROOMS.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) || null;

export const seed = 27122026;

/** painted floor details (pre-rendered once) */
export function decor(g, rand) {
  // Hall of Fame: red carpets + gold lettering
  const fm = room('fame');
  g.fillStyle = 'rgba(190,30,60,.22)';
  for (const dy of [130, 320, 510]) g.fillRect(fm.x + 40, fm.y + dy, fm.w - 80, 26);
  g.font = '900 40px Orbitron, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,210,74,.12)'; g.fillText('HALL OF FAME', fm.x + fm.w / 2, fm.y + fm.h - 50);
  // cinema: aisle lights
  const cn = room('cinema');
  for (let y = cn.y + 120; y < cn.y + cn.h - 20; y += 30) { g.fillStyle = 'rgba(180,140,255,.3)'; g.fillRect(cn.x + 60, y, 4, 4); g.fillRect(cn.x + cn.w - 64, y, 4, 4); }
  // hamster habitat: sawdust
  const hm = room('hamsters');
  for (let i = 0; i < 200; i++) { g.fillStyle = 'rgba(255,220,150,' + (0.05 + rand() * 0.1) + ')'; g.fillRect(hm.x + 20 + rand() * (RW - 40), hm.y + 180 + rand() * (RH - 200), 3, 1.5); }
  // music deck: a light-up dance floor
  const m = room('music');
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
    g.fillStyle = `hsla(${(i * 60 + j * 40) % 360},80%,60%,.13)`;
    g.fillRect(m.x + 150 + i * 40, m.y + 140 + j * 40, 38, 38);
  }
  // reactor: hazard rings
  const r = room('reactor');
  g.strokeStyle = 'rgba(217,168,35,.22)'; g.lineWidth = 6; g.setLineDash([18, 12]);
  g.beginPath(); g.arc(r.x + 260, r.y + 210, 110, 0, TAU); g.stroke(); g.setLineDash([]);
  // greenhouse: soft grass patches
  const gh = room('greenhouse');
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(90,220,140,${0.08 + rand() * 0.12})`; g.fillRect(gh.x + 20 + rand() * (RW - 40), gh.y + 20 + rand() * (RH - 40), 2, 5); }
  // bubble bay: bubble decals
  const b = room('bubble');
  g.strokeStyle = 'rgba(160,230,255,.14)'; g.lineWidth = 2;
  for (let i = 0; i < 18; i++) { g.beginPath(); g.arc(b.x + 40 + rand() * (RW - 80), b.y + 120 + rand() * (RH - 160), 6 + rand() * 18, 0, TAU); g.stroke(); }
  // atrium: compass rose around the directory
  const a = room('atrium');
  g.strokeStyle = 'rgba(54,226,255,.12)'; g.lineWidth = 2;
  for (const rad of [80, 104, 130]) { g.beginPath(); g.arc(a.x + 710, a.y + 210, rad, 0, TAU); g.stroke(); }
  for (let k = 0; k < 8; k++) { const an = k / 8 * TAU; g.beginPath(); g.moveTo(a.x + 710 + Math.cos(an) * 70, a.y + 210 + Math.sin(an) * 70); g.lineTo(a.x + 710 + Math.cos(an) * 150, a.y + 210 + Math.sin(an) * 150); g.stroke(); }
  // "hall of fame" stars on gallery hall floors
  g.font = '700 11px Orbitron, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const h of HALLS) if (h.w > h.h) { g.fillStyle = 'rgba(255,210,74,.16)'; g.fillText('★ HALL OF FAME ★', h.x + h.w / 2, h.y + h.h - 18); }
  // cozy quarters: a little welcome mat
  const q = room('quarters');
  g.fillStyle = 'rgba(255,111,181,.14)'; rr(g, q.x + 210, q.y + 360, 100, 40, 8); g.fill();
}
