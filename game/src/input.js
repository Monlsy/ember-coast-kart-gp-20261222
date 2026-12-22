// Keyboard and mouse input. Arrows/WASD drive, Shift or Space drifts,
// E / Enter / left click uses the held item, holding the mouse button
// steers the kart toward the pointer, Esc pauses, M mutes, R resets.

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 640, y: 360, down: false, clicked: false };
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouse.down = false; });
    const toLogical = (e) => {
      const r = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - r.left) / r.width * 1280,
        y: (e.clientY - r.top) / r.height * 720,
      };
    };
    canvas.addEventListener('pointermove', (e) => { Object.assign(this.mouse, toLogical(e)); });
    canvas.addEventListener('pointerdown', (e) => {
      Object.assign(this.mouse, toLogical(e));
      this.mouse.down = true;
      this.mouse.clicked = true;
    });
    window.addEventListener('pointerup', () => { this.mouse.down = false; });
  }

  down(...names) { return names.some((n) => this.keys.has(n)); }
  justPressed(...names) { return names.some((n) => this.pressed.has(n)); }

  // One frame of driving intent for the player kart.
  driveIntent(playerScreenPos) {
    const intent = { throttle: 0, steer: 0, drift: false, useItem: false };
    if (this.down('arrowup', 'w')) intent.throttle = 1;
    if (this.down('arrowdown', 's')) intent.throttle = -1;
    if (this.down('arrowleft', 'a')) intent.steer -= 1;
    if (this.down('arrowright', 'd')) intent.steer += 1;
    intent.drift = this.down('shift', ' ');
    intent.useItem = this.justPressed('e', 'enter') || this.mouse.clicked;
    // Mouse steering: hold the button and the kart turns toward the pointer.
    if (this.mouse.down && playerScreenPos) {
      const dx = this.mouse.x - playerScreenPos.x;
      if (Math.abs(dx) > 26) intent.steer = Math.sign(dx) * Math.min(1, Math.abs(dx) / 190);
      if (this.mouse.y < playerScreenPos.y - 30 && intent.throttle === 0) intent.throttle = 1;
      if (this.mouse.y > playerScreenPos.y + 90 && intent.throttle === 0) intent.throttle = -1;
    }
    return intent;
  }

  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
