// Walkable-area collision: the union of room/hall rectangles, minus solid props
// and any door that isn't open enough to pass.
import * as SHIP from './shipMap.js';

/** doorOpen(id) -> 0..1 openness. `layout` = { WALK, PROPS, DOORS } (defaults to the story ship). */
export function makeCollider(doorOpen = () => 1, layout = SHIP) {
  const { WALK, DOORS } = layout;
  const RECT_PROPS = layout.PROPS.filter((p) => p.w && !p.ghost);
  const CIRC_PROPS = layout.PROPS.filter((p) => p.r && !p.ghost);
  function insideWalk(px, py) {
    for (const w of WALK) if (px >= w.x && px <= w.x + w.w && py >= w.y && py <= w.y + w.h) return true;
    return false;
  }
  function walkable(x, y, r = 15) {
    if (!insideWalk(x - r, y - r) || !insideWalk(x + r, y - r) || !insideWalk(x - r, y + r) || !insideWalk(x + r, y + r)) return false;
    for (const o of RECT_PROPS) if (x + r > o.x && x - r < o.x + o.w && y + r > o.y && y - r < o.y + o.h) return false;
    for (const c of CIRC_PROPS) { const dx = x - c.x, dy = y - c.y; if (dx * dx + dy * dy < (c.r + r * 0.9) ** 2) return false; }
    for (const d of DOORS) {
      if (doorOpen(d.id) > 0.82) continue;
      if (x + r > d.x && x - r < d.x + d.w && y + r > d.y && y - r < d.y + d.h) return false;
    }
    return true;
  }
  function clearLine(ax, ay, bx, by, r = 3) {
    const d = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(d / 12));
    for (let i = 1; i < n; i++) { const k = i / n; if (!walkable(ax + (bx - ax) * k, ay + (by - ay) * k, r)) return false; }
    return true;
  }
  /** move with axis-separated sliding; returns distance actually moved */
  function slide(o, dx, dy, r) {
    const ox = o.x, oy = o.y;
    if (walkable(o.x + dx, o.y, r)) o.x += dx;
    if (walkable(o.x, o.y + dy, r)) o.y += dy;
    return Math.hypot(o.x - ox, o.y - oy);
  }
  return { walkable, clearLine, slide };
}
