// Pure logic for the Carefree Ship (no DOM) — unit-tested in tests/unit/carefree.test.js.

/** "08/09/2026" (DD/MM/YYYY) → {d, m, y}; null if unreadable */
export function parseDMY(s) {
  const m = String(s || '').trim().match(/^(\d{1,2})\s*[/.\-\s]\s*(\d{1,2})\s*[/.\-\s]\s*(\d{2,4})$/);
  if (!m) return null;
  let y = +m[3];
  if (y < 100) y += 2000;
  return { d: +m[1], m: +m[2], y };
}

/** day / month / year fields compared with the configured answer */
export function checkDate(day, month, year, answer) {
  const a = parseDMY(answer);
  if (!a) return false;
  let y = parseInt(year, 10);
  if (y < 100) y += 2000;
  return parseInt(day, 10) === a.d && parseInt(month, 10) === a.m && y === a.y;
}

// ---------------------------------------------------------------- 4x4 photo swap puzzle
/** a shuffled permutation of 0..n-1 that is never already solved */
export function shuffledTiles(n = 16, rand = Math.random) {
  const a = Array.from({ length: n }, (_, i) => i);
  do {
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  } while (a.filter((v, i) => v === i).length > n / 4);   // keep most tiles out of place
  return a;
}
export const swapTiles = (a, i, j) => { const b = a.slice(); [b[i], b[j]] = [b[j], b[i]]; return b; };
export const tilesSolved = (a) => a.every((v, i) => v === i);

// ---------------------------------------------------------------- lights out (3x3)
export function pressLight(grid, i, n = 3) {
  const g = grid.slice(), r = Math.floor(i / n), c = i % n;
  for (const [dr, dc] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const rr = r + dr, cc = c + dc;
    if (rr >= 0 && rr < n && cc >= 0 && cc < n) g[rr * n + cc] = !g[rr * n + cc];
  }
  return g;
}
/** start from all-on and make random presses, so it is always solvable */
export function scrambleLights(n = 3, presses = 4, rand = Math.random) {
  let g = Array(n * n).fill(true);
  const used = new Set();
  while (used.size < presses) used.add(Math.floor(rand() * n * n));
  for (const i of used) g = pressLight(g, i, n);
  return g.every(Boolean) ? scrambleLights(n, presses, rand) : g;
}
export const lightsSolved = (g) => g.every(Boolean);

// ---------------------------------------------------------------- dials
export function makeDials(count = 3, faces = 6, rand = Math.random) {
  const target = Array.from({ length: count }, () => Math.floor(rand() * faces));
  let cur;
  do cur = Array.from({ length: count }, () => Math.floor(rand() * faces)); while (cur.every((v, i) => v === target[i]));
  return { target, cur, faces };
}
export const turnDial = (d, i) => ({ ...d, cur: d.cur.map((v, k) => (k === i ? (v + 1) % d.faces : v)) });
export const dialsSolved = (d) => d.cur.every((v, i) => v === d.target[i]);
