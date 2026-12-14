// Seeded randomness so every puzzle can be regenerated, unit-tested and replayed.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed = (Math.random() * 2 ** 31) | 0) {
  const next = mulberry32(seed);
  const rng = {
    seed,
    next,
    /** integer in [a, b] inclusive */
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    range: (a, b) => a + next() * (b - a),
    chance: (p) => next() < p,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle: (arr) => {
      const out = arr.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
    /** derive an independent child stream */
    fork: (salt = 1) => makeRng((Math.imul(seed ^ (salt * 0x9e3779b1), 2654435761) >>> 0) || 1),
  };
  return rng;
}

export const newSeed = () => ((Math.random() * 2 ** 31) | 0) || 1;
