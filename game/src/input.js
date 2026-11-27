// input.js — keyboard and mouse for Turkey Run.
// Keys are tracked as held sets plus a pressed queue the game drains once
// per frame, so a jump on the exact frame a key goes down is never lost.
// Mouse clicks are reported as canvas coordinates for menu buttons.

export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = [];
    this.clicks = [];
    this.canvas = canvas;

    this.keyMap = {
      ArrowLeft: 'left', KeyA: 'left',
      ArrowRight: 'right', KeyD: 'right',
      ArrowUp: 'up', KeyW: 'up', Space: 'jump',
      ArrowDown: 'down', KeyS: 'down',
      ShiftLeft: 'sprint', ShiftRight: 'sprint',
      KeyF: 'dash',
      KeyP: 'pause', Escape: 'pause',
      KeyM: 'mute',
      Enter: 'confirm',
    };

    window.addEventListener('keydown', (e) => {
      const action = this.keyMap[e.code];
      if (!action) return;
      e.preventDefault();
      if (!e.repeat) {
        this.held.add(action);
        this.pressed.push(action);
      }
    });
    window.addEventListener('keyup', (e) => {
      const action = this.keyMap[e.code];
      if (action) this.held.delete(action);
    });
    window.addEventListener('blur', () => {
      this.held.clear();
    });

    canvas.addEventListener('mousedown', (e) => {
      const rect = canvas.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
      const y = ((e.clientY - rect.top) / rect.height) * canvas.height;
      this.clicks.push({ x, y });
    });
  }

  isHeld(action) {
    return this.held.has(action);
  }

  // True once per physical press; the game drains it each frame.
  wasPressed(action) {
    const i = this.pressed.indexOf(action);
    if (i === -1) return false;
    this.pressed.splice(i, 1);
    return true;
  }

  anyPressed() {
    return this.pressed.length > 0;
  }

  takeClicks() {
    const out = this.clicks;
    this.clicks = [];
    return out;
  }

  endFrame() {
    // A press that no state consumed this frame is stale next frame.
    this.pressed.length = 0;
  }
}
