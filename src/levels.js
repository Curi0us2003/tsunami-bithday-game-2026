// Missions + story beats. {P} = player robot, {C} = companion, {H} = her name, {S} = ship name.
// Each mission has a cinematic briefing (title card) before it starts.

export const LEVELS = [
  {
    index: 0, key: 'first-contact', name: 'First Contact', location: 'Observation Deck', room: 'observation',
    type: 'tutorial', puzzle: 'diagnostics', station: 'diagnostics', spawn: { x: 1150, y: 225 },
    briefing: 'The ship drifts in silence. Somewhere in the dark, a small robot is waking up — and someone has been waiting for her.',
    objectives: ['Get your bearings', 'Run the boot diagnostics', 'Reconnect with {C}'],
    objective: 'Run the boot diagnostics at the glowing console',
    hint: 'The glowing console is on the Observation Deck\'s top-left wall. Walk up to it and press E.',
    intro: [
      ['boltSurprised', 'Bzzt!! You\'re awake! You\'re actually awake!'],
      ['bolt', 'Welcome back, {P}. The ship\'s Memory Core shattered in the storm. Every memory we saved together… scattered through the ship.'],
      ['boltThink', 'Only you can bring them home. Let\'s start small — a diagnostic. That console, over there!'],
    ],
    done: [['boltHappy', 'All green! Look — the first memory came home.']],
  },
  {
    index: 1, key: 'last-spark', name: 'The Last Spark', location: 'Engineering Room', room: 'engineering',
    type: 'console', puzzle: 'circuit', station: 'circuit', spawn: { x: 1150, y: 470 },
    briefing: 'Power is failing deck by deck. In Engineering, one last spark still flickers — route it home before the ship goes cold.',
    objectives: ['Reach Engineering (Command → Medical Bay → south)', 'Reroute the power grid', 'Stay inside the move budget'],
    objective: 'Restore power: reroute the circuits in Engineering',
    hint: 'Go south through the Command Center, west into the Medical Bay, then south to Engineering. The console is on its top-right wall.',
    intro: [['bolt', 'No power, no memories. The generator in Engineering is dying — the doors just unlocked.']],
    done: [['boltHappy', 'LIGHTS! Real lights! The ship remembers how to glow.']],
  },
  {
    index: 2, key: 'fragments', name: 'Fragments of Yesterday', location: 'Memory Archive', room: 'archive',
    type: 'console', puzzle: 'memorySequence', station: 'memorySequence', spawn: { x: 980, y: 760 },
    briefing: 'The Memory Archive is full of broken echoes. Rebuild them symbol by symbol — and don\'t trust the glitches.',
    objectives: ['Enter the Memory Archive (east of Command)', 'Rebuild every corrupted sequence', 'Ignore the glitch flashes'],
    objective: 'Rebuild the corrupted memory sequences in the Memory Archive',
    hint: 'Go east through the Command Center. The archive console is on the Memory Archive\'s top-right wall.',
    intro: [['boltThink', 'The Memory Archive is throwing errors. Memories in there are corrupted — they need rebuilding, symbol by symbol.']],
    done: [['boltHappy', 'Archive stabilised! You remembered all of that? Show-off.']],
  },
  {
    index: 3, key: 'silent-code', name: 'The Silent Code', location: 'Security Chamber', room: 'navigation',
    type: 'clues', puzzle: 'codebreaker', station: 'codebreaker', spawn: { x: 1800, y: 760 },
    briefing: 'Security sealed the airlock behind a code no one remembers. The crew left clues on the walls. Read them all — then think.',
    objectives: ['Read every clue terminal in the Security Chamber', 'Deduce the code', 'Avoid the security drones'],
    objective: 'Read the clue terminals in the Security Chamber, then crack the code',
    hint: 'The Security Chamber is south of the Memory Archive. Read every blinking terminal along its walls before using the console.',
    intro: [
      ['boltWorried', 'Security locked the airlock with a code. And the drones are waking up — careful.'],
      ['bolt', 'The crew left clues on the terminals around the Security Chamber. Read them all, then crack the code at the console.'],
    ],
    done: [['boltHappy', 'Code accepted! The airlock is open. You\'re basically a genius.']],
  },
  {
    index: 4, key: 'dance-stars', name: 'Dance Through the Stars', location: 'External Airlock', room: 'airlock',
    type: 'console', puzzle: 'asteroids', station: 'asteroids', spawn: { x: 1920, y: 860 },
    briefing: 'Outside the hull, an asteroid field drifts between the ship and its sensors. Fly through it — gracefully, if you can.',
    objectives: ['Reach the External Airlock (east of Security)', 'Fly the asteroid field to the end', 'Collect stardust on the way'],
    objective: 'Suit up at the External Airlock and fly through the asteroid field',
    hint: 'The External Airlock is east of the Security Chamber. The EVA hatch is on its far right wall.',
    intro: [['boltWorried', 'The hull sensors are outside, past an asteroid field. I\'ll… wait here. Wheels don\'t float.']],
    done: [['boltHappy', 'You\'re back! In one piece! I was NOT worried. (I was very worried.)']],
  },
  {
    index: 5, key: 'transmission', name: 'Lost in Transmission', location: 'Communications Room', room: 'comms',
    type: 'console', puzzle: 'signal', station: 'signal', spawn: { x: 2040, y: 860 },
    briefing: 'A transmission has been knocking on the ship for years. Tune every band until the noise becomes a voice.',
    objectives: ['Reach Communications (north of the Archive)', 'Align every frequency band', 'Hold the lock until it clears'],
    objective: 'Reconstruct the lost transmission in Communications',
    hint: 'Communications is north of the Memory Archive. The console is on its top wall.',
    intro: [['boltThink', 'Something\'s stuck in the Communications room — a transmission. Someone has been trying to reach us for a long time.']],
    done: [['boltHappy', 'Signal locked! It was a memory. They\'re ALL memories. This ship is full of them.']],
  },
  {
    index: 6, key: 'ghost', name: 'The Ghost in the Machine', location: 'Central Spaceship', room: 'command',
    type: 'investigation', puzzle: 'saboteur', station: 'saboteur', spawn: { x: 1050, y: 760 },
    briefing: 'Doors open by themselves. Logs vanish. Something in the machine doesn\'t want the memories back. Find out who.',
    objectives: ['Collect evidence across the ship', 'Discard the unreliable clues', 'Accuse the saboteur at Command'],
    objective: 'Collect evidence around the ship, then make your accusation at Command',
    hint: 'Evidence glints in several rooms — check the map (M). The accusation console is on the Command Center\'s top-right wall.',
    intro: [
      ['boltWorried', 'Sparks. Doors opening by themselves. Logs going missing… one of the maintenance bots is sabotaging the ship.'],
      ['bolt', 'Collect the evidence around the ship, then make your accusation at the Command console. Watch the timestamps!'],
    ],
    done: [['boltHappy', 'Case closed! The ghost in the machine has been unplugged. The Memory Core just unsealed…']],
  },
  {
    index: 7, key: 'heart', name: 'The Heart of Everything', location: 'Memory Core', room: 'core',
    type: 'multistage', station: 'core1', spawn: { x: 1150, y: 1010 },
    briefing: 'Everything leads here. Four systems stand between you and the heart of the ship — and the drones guard every one.',
    objectives: ['Stage 1 · Core circuit', 'Stage 2 · The final sequence', 'Stage 3 · The core tunnel', 'Stage 4 · The final transmission'],
    objective: 'Reboot the Memory Core — complete all four stages',
    hint: 'The Memory Core is south of the Command Center. The glowing console tells you which stage is next.',
    stages: [
      { station: 'core1', puzzle: 'circuit', variant: 'final', title: 'Stage 1 · Core Circuit' },
      { station: 'core2', puzzle: 'memorySequence', variant: 'final', title: 'Stage 2 · The Final Sequence' },
      { station: 'core3', puzzle: 'asteroids', variant: 'final', title: 'Stage 3 · The Core Tunnel' },
      { station: 'core4', puzzle: 'signal', variant: 'final', title: 'Stage 4 · The Final Transmission' },
    ],
    intro: [['bolt', 'The Memory Core is open. Four stages to reboot it. Whatever happens in there… I\'m right behind you.']],
    done: [['boltLove', 'It\'s… beating. The heart of the ship is beating again. One last thing — come up to the Observation Deck.']],
  },
  {
    index: 8, key: 'forever', name: 'Forever Starts Here', location: 'Final Observation Deck', room: 'observation',
    type: 'finale', puzzle: 'coreActivation', station: 'heart', spawn: { x: 1150, y: 880 },
    briefing: 'The heart is beating, but it is not awake. Where it all began, one last connection waits to be made.',
    objectives: ['Return to the Observation Deck', 'Align the rings of the Memory Core', 'Bring every memory home'],
    objective: 'Activate the Memory Core from the Observation Deck',
    hint: 'The Observation Deck is north of the Command Center. The heart console is on its top-right wall.',
    intro: [['boltLove', 'Every memory is back… except the one that holds them all together. Come home, {P}. Up to the Observation Deck.']],
    done: [],
  },
];

export const BOLT_IDLE = [
  'Did you know I have fourteen wheels\' worth of feelings? I only have one wheel.',
  'Beep. That means "you\'re doing great". In robot.',
  'I polished my screen for this mission.',
  'If you get stuck, press H and I\'ll think really hard.',
  'Press M for the map. I drew it myself. (I didn\'t.)',
];

export const BOLT_FAIL = [
  'Oof. That one bit back. Try again — I believe in you!',
  'Systems hiccup. Deep breath. You\'ve got this.',
  'Failure is just success that\'s still loading.',
];

export const BOLT_PET = [
  '*happy whirring*', 'Hehe. That tickles my sensors.', 'Best. Partner. Ever.', 'Beep boop! (That\'s robot for "hi".)',
  'I\'d follow you across the whole universe. Oh wait — I am.',
];

export function fill(text, cfg) {
  return String(text)
    .replaceAll('{P}', cfg.playerRobotName)
    .replaceAll('{C}', cfg.companionRobotName)
    .replaceAll('{H}', cfg.herName)
    .replaceAll('{S}', cfg.shipName);
}

export const missionCode = (i) => `MISSION ${String(i).padStart(2, '0')}`;

// Which memories each mission restores (13 memories across 9 missions, in story order).
export const LEVEL_MEMORIES = [[0], [1], [2], [3], [4, 5], [6], [7], [8, 9, 10], [11, 12]];
export const memoriesFor = (level) => LEVEL_MEMORIES[level] || [];
export const levelForMemory = (m) => Math.max(0, LEVEL_MEMORIES.findIndex((l) => l.includes(m)));
/** Memories unlocked by a save: every finished level plus every level before the current one. */
export function unlockedMemories(save) {
  const done = new Set(Object.keys(save?.completed || {}).map(Number));
  for (let i = 0; i < (save?.level || 0); i++) done.add(i);
  return [...done].flatMap(memoriesFor).sort((a, b) => a - b);
}
