// Pure, DOM-free logic for LEVEL 0 · Boot Diagnostics (tutorial console, Medical Bay).

export const SYSTEMS = [
  { id: 'life', label: 'LIFE SUPPORT', code: 'LS-01' },
  { id: 'bio', label: 'BIO-SCANNER', code: 'BS-02' },
  { id: 'bus', label: 'POWER BUS', code: 'PB-03' },
  { id: 'therm', label: 'THERMAL REG', code: 'TR-04' },
  { id: 'comms', label: 'COMMS RELAY', code: 'CR-05' },
  { id: 'sens', label: 'SENSOR GRID', code: 'SG-06' },
];

/**
 * showMode: 'steady' = indicator lamps keep showing the order numbers;
 *           'flash'  = lamps play the order once then go dark (SHOW ORDER replays it).
 * holdSec: seconds the boot button must be held. drainPerSec: fraction of the bar lost per second when released.
 */
export const PARAMS = {
  normal: { switches: 4, showMode: 'steady', holdSec: 1.5, drainPerSec: 0.25, timer: null, flashMs: 700 },
  hard: { switches: 5, showMode: 'flash', holdSec: 2.2, drainPerSec: 0.6, timer: null, flashMs: 600 },
  insane: { switches: 6, showMode: 'flash', holdSec: 2.8, drainPerSec: 1.5, timer: 90, flashMs: 500 },
  final: {
    normal: { switches: 6, showMode: 'flash', holdSec: 2.5, drainPerSec: 0.6, timer: null, flashMs: 600 },
    hard: { switches: 6, showMode: 'flash', holdSec: 3, drainPerSec: 1, timer: 120, flashMs: 520 },
    insane: { switches: 6, showMode: 'flash', holdSec: 3.2, drainPerSec: 2, timer: 75, flashMs: 450 },
  },
};

export function getParams(difficulty = 'hard', variant = 'standard') {
  const d = ['normal', 'hard', 'insane'].includes(difficulty) ? difficulty : 'hard';
  return variant === 'final' ? PARAMS.final[d] : PARAMS[d];
}

/** pick the systems and an activation order that is never simply left-to-right or right-to-left */
export function generateDiagnostics(p, rng) {
  const n = p.switches;
  const systems = rng.shuffle(SYSTEMS).slice(0, n);
  let order;
  const ident = (o) => o.every((v, i) => v === i);
  const rev = (o) => o.every((v, i) => v === n - 1 - i);
  do { order = rng.shuffle(Array.from({ length: n }, (_, i) => i)); } while (ident(order) || rev(order));
  return { systems, order };
}

/** state = { order, progress }. Returns { progress, result: 'ok' | 'done' | 'wrong' | 'ignored' } */
export function pressSwitch(state, idx) {
  const { order, progress } = state;
  if (progress >= order.length) return { progress, result: 'ignored' };
  // already-on switches can't be pressed again
  if (order.slice(0, progress).includes(idx)) return { progress, result: 'ignored' };
  if (order[progress] !== idx) return { progress: 0, result: 'wrong' };
  const next = progress + 1;
  return { progress: next, result: next === order.length ? 'done' : 'ok' };
}

/** boot bar: fills while held, drains when released. Returns the new fill in [0, 1]. */
export function holdStep(fill, dt, holding, p) {
  const v = holding ? fill + dt / p.holdSec : fill - dt * p.drainPerSec;
  return Math.max(0, Math.min(1, v));
}
