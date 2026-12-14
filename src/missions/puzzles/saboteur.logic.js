// Saboteur Protocol (Level 6) — pure case generator + solver. No DOM, Node-importable.
//
// One maintenance bot tampered with a ship system inside a time window. Evidence items
// are constraints on the culprit's traits ({k:'loco'|'res'|'acc'|'clear'}). Genuine items
// are reliable; misleading items carry a detectable flaw (timestamp outside the window,
// a faulty camera, a failed swab kit) and, taken alone, point at an innocent decoy.

export const PARAMS = {
  normal: { suspects: 4, genuine: [3, 4], misleading: 2, bulletin: false, attempts: 3, time: 300, damage: 5, penalty: 20 },
  hard: { suspects: 5, genuine: [3, 4], misleading: 2, bulletin: true, attempts: 2, time: 220, damage: 8, penalty: 30 },
  insane: { suspects: 6, genuine: [4, 4], misleading: 3, bulletin: true, attempts: 1, time: 160, damage: 12, penalty: 40 },
};

export const ROOMS = ['medbay', 'command', 'engineering', 'archive', 'navigation', 'comms', 'observation', 'airlock'];
export const ROOM_NAMES = {
  medbay: 'Medbay', command: 'Command Deck', engineering: 'Engineering', archive: 'Memory Archive', navigation: 'Security Chamber',
  comms: 'Comms Array', observation: 'Observation Dome', airlock: 'Airlock',
};
export const ROOM_THE = (r) => (r === 'engineering' ? 'Engineering' : 'the ' + ROOM_NAMES[r]);
const ROOM_CODE = { medbay: 'MED', command: 'CMD', engineering: 'ENG', archive: 'ARC', navigation: 'NAV', comms: 'COM', observation: 'OBS', airlock: 'AIR' };
const SYSTEMS = {
  medbay: 'oxygen scrubber', command: 'helm relay', engineering: 'coolant manifold', archive: 'memory core',
  navigation: 'star-chart gyro', comms: 'signal booster', observation: 'shield emitter', airlock: 'pressure seal',
};
const TASKS = {
  medbay: 'restocking the repair-gel cabinet', command: 'polishing the captain’s console', engineering: 'tightening reactor bolts',
  archive: 'dusting the data shelves', navigation: 'aligning the star charts', comms: 'recalibrating the antenna rack',
  observation: 'wiping the dome glass', airlock: 'checking the suit lockers',
};

export const NAMES = ['Spanner', 'Polly', 'Dot', 'Ferro', 'Nimbus', 'Rivet', 'Sprocket', 'Widget', 'Juniper', 'Bramble', 'Pixel', 'Quill'];
export const LOCOS = ['wheels', 'treads', 'hover', 'legs'];
export const LOCO_LABEL = { wheels: 'Wheels', treads: 'Treads', hover: 'Hover', legs: 'Legs' };
export const RESIDUES = [
  { key: 'amber', label: 'amber grease', color: '#ffb347' },
  { key: 'cobalt', label: 'cobalt coolant', color: '#4f8dff' },
  { key: 'green', label: 'green gel', color: '#46f0a0' },
  { key: 'violet', label: 'violet plasma', color: '#b77bff' },
  { key: 'silver', label: 'silver filings', color: '#cfd8e3' },
];
export const RES = Object.fromEntries(RESIDUES.map((r) => [r.key, r]));
export const ACCESS = ['', 'GREEN', 'AMBER', 'RED'];
const QUIRKS = ['hums show tunes', 'collects lost bolts', 'never misses a dust bunny', 'talks to the plants', 'counts rivets to relax',
  'keeps a tidy log', 'loves the star-dome', 'polishes everything twice', 'naps in the cargo bay', 'tells terrible jokes', 'hoards spare fuses', 'sings to the reactor'];

// ---------------------------------------------------------------- semantics
/** does suspect `s` satisfy constraint `c` (i.e. could `s` be the culprit given this item)? */
export function fits(c, s) {
  switch (c.k) {
    case 'loco': return c.in.includes(s.loco);
    case 'res': return s.residue === c.eq;
    case 'acc': return s.access >= c.min;
    case 'clear': return s.id !== c.who;
    default: return true; // bulletins etc. carry no constraint
  }
}
/** suspects consistent with every constraint in `items` */
export function candidates(suspects, items) {
  return suspects.filter((s) => items.every((e) => !e.c || fits(e.c, s)));
}
/** solver: apply only reliable evidence */
export function solveCase(prepared, collectedIds = null) {
  const ev = prepared.evidence.filter((e) => e.reliable && (!collectedIds || collectedIds.includes(e.id)));
  return candidates(prepared.suspects, ev.map((e) => ({ c: e.constraint }))).map((s) => s.id);
}

// ---------------------------------------------------------------- time
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
export { hhmm };

// ---------------------------------------------------------------- generator
export function generateCase(params, rng, difficulty = 'hard') {
  for (let attempt = 0; attempt < 500; attempt++) {
    const out = tryGenerate(params, rng, difficulty);
    if (out) return out;
  }
  throw new Error('saboteur: generator failed');
}

function tryGenerate(P, rng, difficulty) {
  const N = P.suspects;
  const room = rng.pick(ROOMS);
  const others = ROOMS.filter((r) => r !== room);
  const start = 13 * 60 + 50 + 5 * rng.int(0, 6);
  const end = start + 15;
  const names = rng.shuffle(NAMES).slice(0, N);
  const quirks = rng.shuffle(QUIRKS);
  const resKeys = rng.shuffle(RESIDUES.map((r) => r.key)).slice(0, Math.max(2, N - 2));
  const suspects = names.map((name, i) => ({
    id: name.toLowerCase(), name,
    loco: rng.pick(LOCOS), residue: rng.pick(resKeys), access: rng.int(1, 3),
    claim: rng.pick(others), quirk: quirks[i],
  }));
  const culprit = rng.pick(suspects);
  const innocents = suspects.filter((s) => s !== culprit);
  const elim = (c) => suspects.filter((s) => !fits(c, s));
  const okAlone = (c) => fits(c, culprit) && elim(c).length >= 1 && N - elim(c).length >= 2;

  // ---- genuine pool
  const pool = [];
  pool.push({ k: 'loco', in: [culprit.loco], mode: 'eq' });
  for (const v of LOCOS) if (v !== culprit.loco) pool.push({ k: 'loco', in: LOCOS.filter((x) => x !== v), mode: 'not', not: v });
  pool.push({ k: 'res', eq: culprit.residue });
  for (let m = 2; m <= culprit.access; m++) pool.push({ k: 'acc', min: m });
  for (const s of innocents) pool.push({ k: 'clear', who: s.id });
  const usable = pool.filter(okAlone);
  // greedy random selection until unique, then minimise
  let chosen = [];
  for (const c of rng.shuffle(usable)) {
    const before = candidates(suspects, chosen.map((x) => ({ c: x }))).length;
    const after = candidates(suspects, chosen.concat(c).map((x) => ({ c: x }))).length;
    if (after < before) chosen.push(c);
    if (after === 1) break;
  }
  if (candidates(suspects, chosen.map((x) => ({ c: x }))).length !== 1) return null;
  for (const c of rng.shuffle(chosen)) {
    const rest = chosen.filter((x) => x !== c);
    if (candidates(suspects, rest.map((x) => ({ c: x }))).length === 1) chosen = rest;
  }
  if (chosen.length < P.genuine[0] || chosen.length > P.genuine[1]) return null;
  const kinds = new Set(chosen.map((c) => c.k));
  if (kinds.size < 2) return null;
  if (chosen.filter((c) => c.k === 'clear').length > Math.ceil(chosen.length / 2)) return null;

  // ---- decoy + misleading pool (true for decoy, false for culprit)
  const decoys = rng.shuffle(innocents).sort((a, b) => diffScore(b, culprit) - diffScore(a, culprit));
  let decoy = null, misleading = null;
  for (const d of decoys) {
    const mp = [];
    if (d.loco !== culprit.loco) mp.push({ k: 'loco', in: [d.loco], mode: 'eq' });
    if (d.residue !== culprit.residue) mp.push({ k: 'res', eq: d.residue });
    if (d.access > culprit.access) mp.push({ k: 'acc', min: d.access });
    mp.push({ k: 'clear', who: culprit.id });
    if (mp.length < P.misleading) continue;
    // prefer sets that, alone, single out the decoy
    let best = null, bestN = 99;
    for (let t = 0; t < 12; t++) {
      const pick = rng.shuffle(mp).slice(0, P.misleading);
      const n = candidates(suspects, pick.map((c) => ({ c }))).length;
      if (n < bestN) { best = pick; bestN = n; }
    }
    // misleading alone must not be "obviously" the same as the genuine set's answer
    if (candidates(suspects, best.map((c) => ({ c }))).some((s) => s.id === culprit.id)) continue;
    decoy = d; misleading = best;
    break;
  }
  if (!decoy) return null;

  // ---- dress items up as evidence
  const system = SYSTEMS[room];
  const roomName = ROOM_NAMES[room];
  const camRooms = rng.shuffle(others);
  const faultyCam = `${ROOM_CODE[culprit.claim]}-B`;
  const kits = rng.shuffle(['K-1', 'K-2', 'K-3', 'K-4', 'K-5']);
  const goodKit = kits[0], badKit = kits[1];
  const inWin = () => start + rng.int(1, 14);
  const outWin = () => (rng.chance(0.5) ? start - rng.int(12, 35) : end + rng.int(8, 30));
  const scanner = `${ROOM_CODE[room]}-DS${rng.int(1, 4)}`;

  const items = [];
  for (const c of chosen) items.push(describe(c, true, null));
  // flaws for misleading items
  const flawFor = (c, i) => {
    if (c.k === 'clear') return rng.chance(0.65) ? 'camera' : 'time';
    if (c.k === 'res') return rng.chance(0.6) ? 'kit' : 'time';
    return 'time';
  };
  misleading.forEach((c, i) => items.push(describe(c, false, flawFor(c, i))));

  function describe(c, reliable, flaw) {
    const t = flaw === 'time' ? outWin() : inWin();
    const time = hhmm(t);
    const base = { c, reliable, flaw, time, minute: t };
    if (c.k === 'loco') {
      const traceOf = { wheels: 'twin wheel ruts', treads: 'fresh tread marks', hover: 'a hover-wash swirl in the dust', legs: 'footprints of a legged unit' };
      const text = c.mode === 'eq'
        ? `Deck scanner ${scanner}, ${time}: ${traceOf[c.in[0]]} at the ${system}. The saboteur moves on ${LOCO_LABEL[c.in[0]].toUpperCase()}.`
        : `Deck scanner ${scanner}, ${time}: no ${({ wheels: 'wheel ruts', treads: 'tread marks', hover: 'hover-wash swirls', legs: 'footprints' })[c.not]} anywhere near the ${system} — the saboteur does NOT move on ${LOCO_LABEL[c.not].toUpperCase()}.`;
      return { ...base, room, title: `Deck scan — ${roomName}`, source: scanner, text };
    }
    if (c.k === 'res') {
      const kit = flaw === 'kit' ? badKit : goodKit;
      return { ...base, room: 'medbay', source: `Swab kit ${kit}`, title: `Residue analysis — Medbay lab`,
        text: `Swab kit ${kit}, sample taken ${time} from the ${system}: residue identified as ${RES[c.eq].label.toUpperCase()}.` };
    }
    if (c.k === 'acc') {
      return { ...base, room: 'command', source: `Hatch log ${ROOM_CODE[room]}`, title: `Hatch log — ${roomName}`,
        text: `Security log, ${time}: the ${roomName} service hatch was opened with ${c.min === 2 ? 'an' : 'a'} ${ACCESS[c.min]}${c.min < 3 ? '-or-higher' : ''} clearance key (no override used).` };
    }
    // clear
    const s = suspects.find((x) => x.id === c.who);
    const cam = flaw === 'camera' ? faultyCam : `${ROOM_CODE[s.claim]}-A`;
    return { ...base, room: s.claim, source: `Camera ${cam}`, title: `Camera still — ${ROOM_NAMES[s.claim]}`,
      text: `Camera ${cam}, ${time}: ${s.name} on screen in ${ROOM_THE(s.claim)}, ${TASKS[s.claim]}.` };
  }

  // ---- rules of evidence (+ bulletin on hard/insane)
  const windowText = `${hhmm(start)}–${hhmm(end)}`;
  const equipRule = `Camera ${faultyCam} is looping old footage and swab kit ${badKit} failed calibration — ignore anything they recorded.`;
  const rules = [
    `Only evidence timestamped ${windowText} counts.`,
    `The saboteur was inside ${ROOM_THE(room)} for the whole window — any bot verifiably seen elsewhere during it is cleared.`,
  ];
  let bulletin = null;
  if (!P.bulletin) rules.push(equipRule);
  else {
    rules.push(difficulty === 'insane'
      ? 'Some ship equipment is malfunctioning — find the maintenance bulletin before trusting any reading.'
      : `Camera ${faultyCam} is looping old footage — ignore it. Other equipment faults are posted on the maintenance bulletin.`);
    const bRoom = rng.pick(others.filter((r) => r !== 'medbay' && r !== 'command'));
    bulletin = { c: null, reliable: true, flaw: null, meta: true, time: hhmm(start - rng.int(40, 90)), room: bRoom, source: 'Maintenance bulletin',
      title: `Maintenance bulletin — ${ROOM_NAMES[bRoom]}`,
      text: difficulty === 'insane' ? `FAULT NOTICE: ${equipRule}` : `FAULT NOTICE: swab kit ${badKit} failed calibration — its readings are void.` };
    items.push(bulletin);
  }

  // ---- sanity: rooms + misleading flags
  let ordered = rng.shuffle(items);
  if (new Set(ordered.map((e) => e.room)).size < 3) return null;
  if (ordered.length < 5 || ordered.length > 8) return null;
  const evidence = ordered.map((e, i) => ({
    id: `sb-${i + 1}`, room: e.room, title: e.title, text: e.text, time: e.time, source: e.source,
    reliable: e.reliable, flaw: e.flaw, meta: !!e.meta, constraint: e.c,
    flawText: e.flaw === 'time' ? `It's timestamped ${e.time}, outside the ${windowText} window.`
      : e.flaw === 'camera' ? `${e.source} is the faulty camera — it's looping old footage.`
      : e.flaw === 'kit' ? `${e.source} failed calibration — its reading is void.` : null,
  }));
  return {
    room, roomName, system, window: { start, end }, windowText, rules,
    faulty: { camera: faultyCam, kit: badKit },
    suspects, culprit: culprit.id, decoy: decoy.id, evidence,
  };
}

function diffScore(a, b) { return (a.loco !== b.loco) + (a.residue !== b.residue) + (a.access > b.access) * 1; }

// ---------------------------------------------------------------- world link
export function prepare(difficulty = 'hard', rng, variant = 'standard') {
  const d = PARAMS[difficulty] ? difficulty : 'hard';
  const cs = generateCase(PARAMS[d], rng, d);
  return {
    kind: 'saboteur', difficulty: d, variant, ...cs,
        collectibles: cs.evidence.map((e) => ({ id: e.id, title: e.title, text: e.text, room: e.room })),
  };
}

// helpers usable by mount + tests
const asItems = (evs) => evs.map((e) => ({ c: e.constraint }));
export function genuineItems(p) { return p.evidence.filter((e) => e.reliable && !e.meta); }
export function misleadingItems(p) { return p.evidence.filter((e) => !e.reliable); }
export function candidatesFor(p, evs) { return candidates(p.suspects, asItems(evs)).map((s) => s.id); }

/** why a suspect is excluded by a single evidence item (text), or null */
export function clearReason(p, e, s) {
  const c = e.constraint;
  if (!c || fits(c, s)) return null;
  if (c.k === 'loco') return `${s.name} moves on ${LOCO_LABEL[s.loco].toLowerCase()}, which doesn't match the ${e.title.toLowerCase()}.`;
  if (c.k === 'res') return `${s.name} leaves ${RES[s.residue].label}, not ${RES[c.eq].label}.`;
  if (c.k === 'acc') return `${s.name} only has ${ACCESS[s.access]} clearance — too low for that hatch.`;
  if (c.k === 'clear') return `${s.name} was on camera elsewhere during the window.`;
  return null;
}

/**
 * Bolt's hint for the current state.
 * @param {object} p prepared case
 * @param {string[]} collected ids
 * @param {{cleared:Set<string>, hinted:Set<string>}} st
 */
export function sabHint(p, collected, st) {
  const have = p.evidence.filter((e) => collected.includes(e.id));
  // 1) the player cleared the real culprit
  const cul = p.suspects.find((s) => s.id === p.culprit);
  if (st.cleared?.has(cul.id)) return { key: 'cul', text: `Re-check ${cul.name} — no reliable evidence clears them.` };
  // 2) explain an unreliable item they hold
  for (const e of have) if (!e.reliable && !st.hinted?.has(e.id)) {
    return { key: e.id, text: `Don't trust the ${e.title}: ${e.flawText}` };
  }
  // 3) a reliable item clears someone not yet marked
  for (const e of have) if (e.reliable && e.constraint) {
    for (const s of p.suspects) if (!st.cleared?.has(s.id)) {
      const r = clearReason(p, e, s);
      if (r && !st.hinted?.has(e.id + s.id)) return { key: e.id + s.id, text: `The ${e.title} (${e.time}) clears ${s.name}: ${r}` };
    }
  }
  // 4) evidence still out there
  const missing = p.evidence.filter((e) => !collected.includes(e.id));
  if (missing.length) {
    const rooms = [...new Set(missing.map((e) => ROOM_NAMES[e.room]))];
    return { key: 'missing', text: `There's still evidence aboard — search the ${rooms.join(', ')}.` };
  }
  return { key: 'done', text: 'Every reliable item is applied — only one bot is left standing. Make the accusation.' };
}

/** normalise ctx.data for the case file (works with a partial or missing collected list) */
export function readCase(data, fallback) {
  let prepared = data && data.prepared;
  let collected = data && data.collected;
  if (!prepared || prepared.kind !== 'saboteur' || !Array.isArray(prepared.evidence)) {
    prepared = fallback();
    if (!Array.isArray(collected)) collected = prepared.collectibles.map((c) => c.id);
  }
  const ids = new Set(Array.isArray(collected) ? collected : []);
  const have = prepared.evidence.filter((e) => ids.has(e.id));
  return { prepared, have, isHave: (e) => ids.has(e.id) };
}
