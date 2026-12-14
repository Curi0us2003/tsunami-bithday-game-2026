// World-level difficulty (exploration hazards, energy, hints, scoring).
// Each puzzle module tunes its own mechanics from ctx.difficulty (see PARAMS in each puzzle).

export const DIFFICULTY = {
  normal: {
    label: 'Normal',
    blurb: 'Moderate timers, more attempts, hints from Bolt, drones only patrol.',
    details: ['Longer mission timers', 'More attempts & mistakes allowed', 'Bolt gives hints (H)', 'Security drones patrol but never chase'],
    droneTier: 1,         // which drone groups appear (1 = basic)
    droneChase: false,
    droneSpeed: 0.85,
    coneRange: 150,
    alertTime: 0.9,
    hitDamage: 15,
    vision: 360,
    hints: true,
    idleHints: true,
    stageRefill: 35,      // energy refilled between Final Reboot stages
    scoreMult: 1,
  },
  hard: {
    label: 'Hard',
    blurb: 'Tighter timers, fewer attempts, distractors, drones that hunt you.',
    details: ['Reduced time limits', 'Fewer attempts, extra distractors', 'Hints cost points', 'Drones spot you and give chase'],
    droneTier: 2,
    droneChase: true,
    droneSpeed: 1,
    coneRange: 185,
    alertTime: 0.55,
    hitDamage: 25,
    vision: 280,
    hints: true,
    idleHints: true,
    stageRefill: 15,
    scoreMult: 1.5,
  },
  insane: {
    label: 'Insane',
    blurb: 'Strict timers, multi-condition puzzles, no hints, very few mistakes.',
    details: ['Strict timers, minimal attempts', 'Extra puzzle conditions', 'No hints at all', 'More, faster drones with wider vision'],
    droneTier: 3,
    droneChase: true,
    droneSpeed: 1.18,
    coneRange: 215,
    alertTime: 0.32,
    hitDamage: 35,
    vision: 220,
    hints: false,
    idleHints: false,
    stageRefill: 0,
    scoreMult: 2,
  },
};

export const getDiff = (d) => DIFFICULTY[d] || DIFFICULTY.hard;

/** Score + rating for a completed level. Pure, unit-tested. */
export function scoreLevel(r, difficulty) {
  const D = getDiff(difficulty);
  let raw = 1000;
  if (r.timeTotal) raw += Math.round(500 * Math.max(0, r.timeLeft || 0) / r.timeTotal);
  else raw += Math.max(0, 300 - Math.round((r.seconds || 0) / 2));
  raw -= 60 * (r.mistakes || 0);
  raw -= 100 * (r.hintsUsed || 0);
  raw -= 40 * (r.hits || 0);
  raw -= 150 * (r.restarts || 0);
  const bonus = Object.values(r.bonus || {}).filter((b) => b && b.achieved).length;
  raw += 200 * bonus;
  raw = Math.max(100, raw);
  const rating = raw >= 1450 ? 'S' : raw >= 1150 ? 'A' : raw >= 850 ? 'B' : 'C';
  return { raw, score: Math.round(raw * D.scoreMult), rating, bonusCount: bonus };
}
