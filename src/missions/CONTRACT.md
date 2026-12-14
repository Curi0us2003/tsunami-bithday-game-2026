# Mission puzzle contract

Every mission mini-game is one ES module in `src/missions/puzzles/<id>.js`.
The game opens it inside the holographic mission panel (`missionPanel.js`),
which owns the header, timer bar, energy bar, hint button, pause menu and the
complete/failed screens. A puzzle only draws its own play area.

## Module shape

```js
import './<id>.css';            // optional, styles scoped under .pz-<id>
export const id = 'circuit';
export const PARAMS = { normal: {...}, hard: {...}, insane: {...} }; // difficulty tuning
export function mount(root, ctx) {
  // build DOM / canvas inside `root` (already empty; it scrolls if needed)
  return {
    destroy() {},                // REQUIRED: stop rAF loops, timers, listeners
    hint() { return 'text' },    // optional: Bolt's hint for the CURRENT state (null = none)
    onKey(e) {},                 // optional: keydown (Esc and H are taken by the panel)
    pause() {}, resume() {},     // optional: real-time puzzles must freeze here
    debugSolve() {},             // optional, dev/testing only: drive the puzzle to a solved state
  };
}
```

Also export pure, DOM-free functions for generation/solving so they can be
unit-tested with `node --test` (e.g. `generateCircuit(params, rng)`,
`solve(...)`). Tests live in `tests/unit/<id>.test.js` and import the module
directly — so the module must not touch `document`/`window` at import time
(CSS imports are fine in Vite but break plain Node: put generators in a
separate file `src/missions/puzzles/<id>.logic.js` with no imports of CSS/DOM,
and have `<id>.js` import from it).

## World-linked puzzles (Codebreaker, Saboteur)

These also export `prepare(difficulty, rng, variant) -> prepared` which the game
calls when the level starts (before the player reaches the console). `prepared`
must be JSON-serialisable (it is saved for reloads) and contain
`collectibles: [{ id, title, text, room }]` — the clue terminals / evidence the
game places in the ship. `room` is one of
`medbay command engineering archive navigation comms observation airlock`
(Codebreaker: all `navigation`). The game shows `title` + `text` when the
player reads one and passes `{ prepared, collected: [ids read so far] }` as
`ctx.data` when the console opens. The puzzle must still be openable with a
partial `collected` list (show what's known, let them guess or go back).

## ctx (what the panel gives you)

| member | meaning |
|---|---|
| `difficulty` | `'normal' \| 'hard' \| 'insane'` — must change real mechanics (sizes, time, attempts, distractors, extra rules), not just labels |
| `variant` | `'standard'` or `'final'` (Level 7 reuses puzzles as a harder stage — make it noticeably tougher) |
| `rng` | seeded RNG: `next() int(a,b) range(a,b) chance(p) pick(arr) shuffle(arr) fork(salt)` (see `src/core/rng.js`). Use it for ALL randomness |
| `data` | level data the game passes in (Codebreaker/Saboteur: `{ prepared, collected: [ids] }`) |
| `isTouch` | coarse pointer → make targets ≥ 44px, no hover-only info |
| `sfx(name)` | sounds: `click hover type tick rotate good bad alarm powerup powerdown zap hit pickup checkpoint door locked whoosh scan start success fail unlock heartbeat bolt boltSad luna hum` |
| `setStatus(text)` | one-line objective/status under the title |
| `setSize('normal'\|'wide'\|'full')` | panel width (`full` = near fullscreen, for arcade play) |
| `timer.start(sec, onExpire?)` | show the mission countdown. Default expiry = `ctx.fail('Time ran out')` |
| `timer.stop() / add(sec) / remaining()` | |
| `damage(n)` | drain the player's energy (shared across the level). At 0 the panel fails the mission automatically |
| `mistake(n=1)` | count an error (affects score/rating; shown in the panel) |
| `complete({ bonus, message })` | solved. `bonus` = `{ key: { label: 'No errors', achieved: true } }` for optional objectives |
| `fail(reason)` | failed (panel offers Retry / Return) |
| `isPaused()` | true while the pause menu is open |

Rules:
- Difficulty must be **hard but logically solvable**. Never require luck.
  Generators must be validated by a solver in the unit tests (uniqueness /
  reachability / a gap always exists, etc.).
- Penalties: wrong actions call `ctx.mistake()` and usually `ctx.damage(n)`
  (Normal ~5, Hard ~8, Insane ~12 energy) — don't fail instantly unless the
  difficulty says so (e.g. Insane attempt limits).
- `hint()` must be genuinely useful for the current state (it is disabled on
  Insane by the panel).
- Keyboard + mouse + touch must all work. Respect `prefers-reduced-motion` for
  decorative motion.

## Look

Deep-space black, hull steel, neon cyan/blue for systems, orange for hazards,
pink for "heart/memory" moments. Use the CSS tokens in `src/styles/tokens.css`
(`--cyan --blue --orange --pink --green --red --yellow --white --muted --panel
--panel-2 --panel-3 --line --line-hi`, fonts `--font-display` (Orbitron),
`--font-ui` (Rajdhani), `--font-mono` (Share Tech Mono), `--clip`/`--clip-sm`
cut-corner shapes). Buttons: reuse `.mp-btn` / `.mp-btn.mp-primary`.
It must read as a game console — angled frames, readouts, scanlines,
glowing active elements — never a web form or rounded web cards.
Glow is wanted (the brief asks for neon, glowing consoles) but keep it on
active/important elements, not everywhere.

## Testing your puzzle

`npm run dev` then open `/lab.html?puzzle=<id>&diff=hard&variant=standard`.
The lab opens your puzzle in the real panel with fake energy, and exposes
`window.__lab` = `{ panel, events: [...] }` (events: complete/fail/abort with
payloads) for Playwright. `panel.debugSolve()` calls your `debugSolve`.
