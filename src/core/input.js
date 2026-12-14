// Keyboard + virtual joystick + action buttons, unified into one state object.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered this frame
    this.joy = { active: false, id: null, sx: 0, sy: 0, dx: 0, dy: 0 };
    this.enabled = true;
    this.handlers = {};

    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && this.enabled) e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => { this.keys.clear(); this.joy.active = false; });

    // virtual joystick: touch anywhere on the left 60% of the canvas
    canvas.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' || !this.enabled) return;
      if (e.clientX > innerWidth * 0.62) return;
      this.joy = { active: true, id: e.pointerId, sx: e.clientX, sy: e.clientY, dx: 0, dy: 0 };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      const j = this.joy;
      if (!j.active || e.pointerId !== j.id) return;
      let dx = e.clientX - j.sx, dy = e.clientY - j.sy;
      const d = Math.hypot(dx, dy), max = 54;
      if (d > max) { j.sx += (dx / d) * (d - max); j.sy += (dy / d) * (d - max); dx = (dx / d) * max; dy = (dy / d) * max; }
      j.dx = dx / max; j.dy = dy / max;
    });
    const end = (e) => { if (e.pointerId === this.joy.id) this.joy = { active: false, id: null, sx: 0, sy: 0, dx: 0, dy: 0 }; };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', end);
  }

  /** movement vector, length ≤ 1 */
  move() {
    if (!this.enabled) return { x: 0, y: 0 };
    const k = this.keys;
    let x = 0, y = 0;
    if (k.has('a') || k.has('arrowleft')) x -= 1;
    if (k.has('d') || k.has('arrowright')) x += 1;
    if (k.has('w') || k.has('arrowup')) y -= 1;
    if (k.has('s') || k.has('arrowdown')) y += 1;
    if (this.joy.active) { x += this.joy.dx; y += this.joy.dy; }
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return { x, y };
  }

  /** consume an edge-triggered key */
  hit(...names) {
    for (const n of names) if (this.pressed.has(n)) { this.pressed.delete(n); return true; }
    return false;
  }

  endFrame() { this.pressed.clear(); }
  clear() { this.keys.clear(); this.pressed.clear(); this.joy.active = false; }
}
