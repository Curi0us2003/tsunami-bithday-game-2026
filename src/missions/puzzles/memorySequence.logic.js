// Pure, DOM-free logic for LEVEL 2 · Memory Recovery (glyph sequence recall).

export const GLYPH_COUNT = 16;

/** semitone offsets per glyph: every glyph has its own clearly different tone */
export const GLYPH_SEMIS = [-12, -10, -8, -7, -5, -3, -1, 0, 2, 4, 5, 7, 9, 11, 12, 14];
export const glyphPitch = (g) => 2 ** (GLYPH_SEMIS[g % GLYPH_COUNT] / 12);

export const PARAMS = {
  normal: {
    symbols: [6, 8, 9], lengths: [4, 5, 6], distractors: [0, 0, 0], reverse: [false, false, false],
    shuffle: false, flashMs: 650, gapMs: 300, recallBase: 6, recallPerStep: 1.6, maxMistakes: 3, damage: 5,
  },
  hard: {
    symbols: [8, 9, 12, 12], lengths: [5, 6, 7, 8], distractors: [1, 2, 2, 3], reverse: [false, false, false, false],
    shuffle: false, flashMs: 520, gapMs: 250, recallBase: 4, recallPerStep: 1.3, maxMistakes: 2, damage: 8,
  },
  insane: {
    symbols: [12, 12, 16, 16, 16], lengths: [6, 7, 8, 9, 10], distractors: [2, 2, 3, 3, 4], reverse: [false, false, true, false, true],
    shuffle: true, flashMs: 450, gapMs: 210, recallBase: 3, recallPerStep: 1.05, maxMistakes: 1, damage: 12,
  },
  final: {
    normal: {
      symbols: [12, 12], lengths: [8, 9], distractors: [2, 3], reverse: [false, true],
      shuffle: false, flashMs: 580, gapMs: 270, recallBase: 6, recallPerStep: 1.4, maxMistakes: 2, damage: 5,
    },
    hard: {
      symbols: [16, 16], lengths: [9, 10], distractors: [3, 4], reverse: [false, true],
      shuffle: false, flashMs: 500, gapMs: 240, recallBase: 4, recallPerStep: 1.2, maxMistakes: 2, damage: 8,
    },
    insane: {
      symbols: [16, 16], lengths: [10, 12], distractors: [4, 5], reverse: [false, true],
      shuffle: true, flashMs: 450, gapMs: 210, recallBase: 3, recallPerStep: 1.0, maxMistakes: 1, damage: 12,
    },
  },
};

export function getParams(difficulty = 'hard', variant = 'standard') {
  const d = PARAMS[difficulty] && difficulty !== 'final' ? difficulty : 'hard';
  return variant === 'final' ? PARAMS.final[d] : PARAMS[d];
}

export const roundCount = (p) => p.lengths.length;

/** grid columns for a tile count */
export const columnsFor = (n) => (n <= 6 ? 3 : n === 9 ? 3 : 4);

/**
 * Generate one round.
 * @returns {{
 *   layout:number[], sequence:number[], expected:number[], reverse:boolean,
 *   timeline:{kind:'step'|'decoy', glyph:number, t:number, dur:number, step?:number}[],
 *   shuffledLayout:number[]|null, recallSec:number, playbackMs:number }}
 */
export function generateRound(p, r, rng) {
  const symbols = p.symbols[r], L = p.lengths[r], D = Math.min(p.distractors[r], L - 1);
  const all = Array.from({ length: GLYPH_COUNT }, (_, i) => i);
  const layout = rng.shuffle(all).slice(0, symbols);

  // sequence: no immediate repeats, no glyph more than ceil(L/3)+1 times
  const cap = Math.ceil(L / 3) + 1;
  const count = new Map();
  const sequence = [];
  for (let i = 0; i < L; i++) {
    const options = layout.filter((g) => g !== sequence[i - 1] && (count.get(g) || 0) < cap);
    const g = rng.pick(options);
    sequence.push(g); count.set(g, (count.get(g) || 0) + 1);
  }

  // decoys sit in their own slot between two real steps; never the same glyph as either neighbour
  const gaps = rng.shuffle(Array.from({ length: L - 1 }, (_, i) => i + 1)).slice(0, D).sort((a, b) => a - b);
  const slots = [];
  for (let i = 0; i < L; i++) {
    if (gaps.includes(i)) {
      const options = layout.filter((g) => g !== sequence[i - 1] && g !== sequence[i]);
      slots.push({ kind: 'decoy', glyph: rng.pick(options) });
    }
    slots.push({ kind: 'step', glyph: sequence[i], step: i });
  }
  const period = p.flashMs + p.gapMs;
  const timeline = slots.map((s, k) => ({ ...s, t: k * period, dur: p.flashMs }));
  const playbackMs = slots.length * period;

  const reverse = !!p.reverse[r];
  const expected = reverse ? sequence.slice().reverse() : sequence.slice();

  let shuffledLayout = null;
  if (p.shuffle) {
    // relocate: at least 3/4 of the glyphs must land on a different tile
    for (let tries = 0; tries < 50; tries++) {
      const s = rng.shuffle(layout);
      const moved = s.filter((g, i) => g !== layout[i]).length;
      shuffledLayout = s;
      if (moved >= Math.ceil(layout.length * 0.75)) break;
    }
  }
  const recallSec = Math.ceil(p.recallBase + p.recallPerStep * L);
  return { layout, sequence, expected, reverse, timeline, shuffledLayout, recallSec, playbackMs };
}

/** check one input against the expected sequence: 'ok' | 'done' | 'wrong' */
export function checkInput(expected, entered, glyph) {
  const i = entered.length;
  if (i >= expected.length || expected[i] !== glyph) return 'wrong';
  return i === expected.length - 1 ? 'done' : 'ok';
}
