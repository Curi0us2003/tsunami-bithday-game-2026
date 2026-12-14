// THE LITTLE UNIVERSE — ship layout (world units ≈ px at zoom 1).
//
//              [Observation Deck]          [Communications]
//                      |                          |
//  [Medical Bay] — [Command Center] ———— [Memory Archive]
//        |                 |                      |
//  [Engineering] —— [Memory Core] ———— [Security Chamber] —— [External Airlock]
//
// Doors unlock as levels progress (`unlock` = level index that opens it).

export const ROOMS = [
  { id: 'medbay', name: 'Medical Bay', x: 200, y: 600, w: 360, h: 300, base: '#2b4a5c', tile: '#33576b', lamp: '150,230,255' },
  { id: 'command', name: 'Command Center', x: 900, y: 560, w: 500, h: 380, base: '#2c3450', tile: '#343d5c', lamp: '170,200,255' },
  { id: 'observation', name: 'Observation Deck', x: 860, y: 100, w: 580, h: 260, base: '#252b47', tile: '#2c3354', lamp: '200,170,255', window: true },
  { id: 'archive', name: 'Memory Archive', x: 1740, y: 600, w: 360, h: 300, base: '#2b2b48', tile: '#333356', lamp: '140,170,255' },
  { id: 'comms', name: 'Communications', x: 1740, y: 120, w: 360, h: 280, base: '#33305a', tile: '#3b386a', lamp: '190,150,255', window: true },
  { id: 'core', name: 'Memory Core', x: 900, y: 1240, w: 500, h: 400, base: '#2a2338', tile: '#322a44', lamp: '255,140,200' },
  { id: 'engineering', name: 'Engineering', x: 200, y: 1260, w: 360, h: 340, base: '#46362e', tile: '#523f35', lamp: '255,190,120' },
  { id: 'navigation', name: 'Security Chamber', x: 1740, y: 1240, w: 360, h: 320, base: '#23403f', tile: '#2a4b49', lamp: '120,255,220', window: true },
  { id: 'airlock', name: 'External Airlock', x: 2380, y: 1300, w: 240, h: 200, base: '#383a44', tile: '#40434f', lamp: '255,170,90' },
];

// halls: a door sits at the middle of each hall
export const HALLS = [
  { id: 'h_med_eng', x: 340, y: 900, w: 80, h: 360, unlock: 1, link: ['medbay', 'engineering'] },
  { id: 'h_med_cmd', x: 560, y: 720, w: 340, h: 80, unlock: 1, link: ['medbay', 'command'] },
  { id: 'h_cmd_arc', x: 1400, y: 720, w: 340, h: 80, unlock: 2, link: ['command', 'archive'] },
  { id: 'h_arc_nav', x: 1880, y: 900, w: 80, h: 340, unlock: 3, link: ['archive', 'navigation'] },
  { id: 'h_nav_air', x: 2100, y: 1360, w: 280, h: 80, unlock: 4, link: ['navigation', 'airlock'] },
  { id: 'h_arc_comms', x: 1880, y: 400, w: 80, h: 200, unlock: 5, link: ['comms', 'archive'] },
  { id: 'h_cmd_obs', x: 1110, y: 360, w: 80, h: 200, unlock: 1, link: ['observation', 'command'] },
  { id: 'h_cmd_core', x: 1110, y: 940, w: 80, h: 300, unlock: 7, link: ['command', 'core'] },
  { id: 'h_eng_core', x: 560, y: 1400, w: 340, h: 80, unlock: 7, link: ['engineering', 'core'] },
  { id: 'h_core_nav', x: 1400, y: 1400, w: 340, h: 80, unlock: 7, link: ['core', 'navigation'] },
];

export const DOORS = HALLS.map((h) => {
  const horiz = h.w > h.h;
  return horiz
    ? { id: h.id, hall: h, horiz, x: h.x + h.w / 2 - 7, y: h.y, w: 14, h: h.h, cx: h.x + h.w / 2, cy: h.y + h.h / 2, unlock: h.unlock }
    : { id: h.id, hall: h, horiz, x: h.x, y: h.y + h.h / 2 - 7, w: h.w, h: 14, cx: h.x + h.w / 2, cy: h.y + h.h / 2, unlock: h.unlock };
});

export const WALK = [...ROOMS, ...HALLS];

// solid props (rects have w/h, circles have r)
export const PROPS = [
  // medbay
  { k: 'bed', x: 220, y: 780, w: 92, h: 42 }, { k: 'bed', x: 220, y: 840, w: 92, h: 42 },
  { k: 'cabinet', x: 500, y: 816, w: 44, h: 66 },
  // command
  { k: 'holotable', x: 1150, y: 760, r: 58 },
  { k: 'console', x: 930, y: 576, w: 100, h: 32 }, { k: 'console', x: 1205, y: 576, w: 70, h: 32 },
  // observation
  { k: 'bench', x: 960, y: 250, w: 120, h: 28 }, { k: 'bench', x: 1240, y: 250, w: 120, h: 28 },
  { k: 'telescope', x: 1385, y: 165, r: 22 },
  // archive (aisles keep both doors + the centre column clear)
  { k: 'rack', x: 1760, y: 640, w: 90, h: 22 }, { k: 'rack', x: 1760, y: 840, w: 90, h: 22 },
  { k: 'rack', x: 1990, y: 680, w: 90, h: 22 }, { k: 'rack', x: 1990, y: 740, w: 90, h: 22 }, { k: 'rack', x: 1990, y: 800, w: 90, h: 22 },
  // comms
  { k: 'dish', x: 2020, y: 200, r: 34 }, { k: 'console', x: 1760, y: 136, w: 80, h: 30 },
  // memory core
  { k: 'core', x: 1150, y: 1440, r: 80 },
  // engineering
  { k: 'generator', x: 230, y: 1440, w: 110, h: 60 }, { k: 'generator', x: 230, y: 1520, w: 110, h: 60 },
  { k: 'generator', x: 440, y: 1536, w: 92, h: 46 },
  // navigation
  { k: 'startable', x: 1920, y: 1420, r: 44 },
  // airlock
  { k: 'crate', x: 2400, y: 1440, w: 44, h: 44 },
];

// mission consoles (one per level; Level 7 has five stage consoles)
export const STATIONS = {
  diagnostics: { x: 1000, y: 132, room: 'observation' },
  circuit: { x: 500, y: 1292, room: 'engineering' },
  memorySequence: { x: 2050, y: 632, room: 'archive' },
  codebreaker: { x: 1800, y: 1272, room: 'navigation' },
  asteroids: { x: 2590, y: 1400, room: 'airlock', wall: 'right' },
  signal: { x: 1900, y: 152, room: 'comms' },
  saboteur: { x: 1320, y: 592, room: 'command' },
  core1: { x: 965, y: 1300, room: 'core' },
  core2: { x: 1335, y: 1300, room: 'core' },
  core3: { x: 965, y: 1580, room: 'core' },
  core4: { x: 1335, y: 1580, room: 'core' },
  heart: { x: 1290, y: 132, room: 'observation' },
};

// The in-world Memory Archive terminal (opens the archive room)
export const ARCHIVE_TERMINAL = { x: 1800, y: 614, room: 'archive' };

// Hidden keepsakes the companion sniffs out (one per room, found by walking near with him)
export const KEEPSAKES = [
  { id: 'k-obs', room: 'observation', x: 1420, y: 330, name: 'a paper star' },
  { id: 'k-med', room: 'medbay', x: 520, y: 650, name: 'a tiny bandage with a heart on it' },
  { id: 'k-eng', room: 'engineering', x: 300, y: 1360, name: "a polished bolt (he insists it's a gift)" },
  { id: 'k-cmd', room: 'command', x: 1370, y: 905, name: "a captain's pin" },
  { id: 'k-arc', room: 'archive', x: 1775, y: 780, name: 'a ticket stub from somewhere far away' },
  { id: 'k-nav', room: 'navigation', x: 2060, y: 1420, name: 'a compass that always points to you' },
  { id: 'k-com', room: 'comms', x: 2000, y: 375, name: 'a recorded "hello" on loop' },
  { id: 'k-air', room: 'airlock', x: 2590, y: 1330, name: 'a piece of stardust in a jar' },
  { id: 'k-core', room: 'core', x: 925, y: 1440, name: 'a warm little spark' },
];

// Level 3 clue terminals (Security Chamber)
export const CLUE_SPOTS = [
  { x: 2040, y: 1268 }, { x: 2076, y: 1310 }, { x: 2076, y: 1500 }, { x: 2000, y: 1536 },
  { x: 1850, y: 1536 }, { x: 1764, y: 1530 }, { x: 1764, y: 1372 }, { x: 1890, y: 1268 },
];

// Level 6 evidence spots per room
export const EVIDENCE_SPOTS = {
  medbay: [{ x: 250, y: 640 }, { x: 520, y: 760 }, { x: 420, y: 860 }],
  command: [{ x: 950, y: 900 }, { x: 1370, y: 680 }, { x: 1050, y: 640 }],
  engineering: [{ x: 250, y: 1300 }, { x: 520, y: 1480 }, { x: 380, y: 1380 }],
  archive: [{ x: 1775, y: 700 }, { x: 2060, y: 860 }, { x: 1920, y: 650 }],
  navigation: [{ x: 1800, y: 1500 }, { x: 2050, y: 1350 }, { x: 1990, y: 1490 }],
  comms: [{ x: 1780, y: 360 }, { x: 2060, y: 330 }, { x: 1800, y: 250 }],
  observation: [{ x: 900, y: 320 }, { x: 1400, y: 300 }, { x: 1150, y: 140 }],
  airlock: [{ x: 2420, y: 1340 }, { x: 2560, y: 1470 }, { x: 2480, y: 1360 }],
};

// security drone patrols: tier = lowest difficulty tier that spawns it, minLevel = first level it appears
export const DRONE_ROUTES = [
  { tier: 1, minLevel: 3, route: [[960, 640], [1340, 640], [1340, 880], [960, 880]] },
  { tier: 1, minLevel: 3, route: [[1800, 1330], [2040, 1330], [2040, 1510], [1800, 1510]] },
  { tier: 2, minLevel: 3, route: [[1450, 760], [1700, 760]] },
  { tier: 3, minLevel: 3, route: [[380, 930], [380, 1230]] },
  { tier: 2, minLevel: 4, route: [[2130, 1400], [2350, 1400]] },
  { tier: 1, minLevel: 5, route: [[1790, 300], [2050, 300]] },
  { tier: 2, minLevel: 5, route: [[1920, 430], [1920, 580]] },
  { tier: 3, minLevel: 2, route: [[260, 1330], [500, 1330]] },
  { tier: 3, minLevel: 5, route: [[1800, 770], [1940, 770]] },
  { tier: 1, minLevel: 7, route: [[1000, 1320], [1300, 1320], [1300, 1560], [1000, 1560]] },
  { tier: 2, minLevel: 7, route: [[1300, 1560], [1000, 1560], [1000, 1320], [1300, 1320]] },
];

export const SPARK_SPOTS = [
  { x: 562, y: 724, untilLevel: 2 }, { x: 420, y: 1264, untilLevel: 2 }, { x: 1404, y: 724, untilLevel: 3 },
  { x: 1884, y: 1236, untilLevel: 4 }, { x: 1884, y: 404, untilLevel: 6 }, { x: 1114, y: 944, untilLevel: 8 },
  { x: 2104, y: 1364, untilLevel: 5 },
];

export const WORLD = (() => {
  let w = 0, h = 0;
  for (const r of WALK) { w = Math.max(w, r.x + r.w); h = Math.max(h, r.y + r.h); }
  return { w: w + 100, h: h + 100 };
})();

export const roomAt = (x, y) => ROOMS.find((r) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) || null;
