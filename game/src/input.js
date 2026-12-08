// Keyboard and touch input, read as one per-frame snapshot. The match asks
// for held state (move, sprint) and for edges (pass, shoot, pause) so a tap
// fires exactly once. Touch draws nothing itself — it fills the same fields
// from an on-screen stick and buttons that render.js paints.

const KEYMAP = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  pass: ['KeyJ', 'KeyZ'],
  shoot: ['KeyK', 'KeyX'],
  switchPlayer: ['KeyL', 'KeyC'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  pause: ['KeyP', 'Escape'],
  confirm: ['Enter', 'Space'],
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this.edges = new Set();
    this.touch = { active: false, moveX: 0, moveY: 0, pass: false, shoot: false, sprint: false };
    this.touchEdges = new Set();
    this.#bindKeyboard();
    this.#bindTouch();
  }

  #bindKeyboard() {
    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.down.add(event.code);
      this.edges.add(event.code);
      if (Object.values(KEYMAP).flat().includes(event.code)) event.preventDefault();
    });
    window.addEventListener('keyup', (event) => this.down.delete(event.code));
    window.addEventListener('blur', () => this.down.clear());
  }

  #bindTouch() {
    const stick = { id: null, cx: 0, cy: 0 };
    const buttons = { pass: false, shoot: false, sprint: false };
    const onStart = (event) => {
      this.touch.active = true;
      const rect = this.canvas.getBoundingClientRect();
      for (const t of event.changedTouches) {
        const x = ((t.clientX - rect.left) / rect.width) * this.canvas.width;
        const y = ((t.clientY - rect.top) / rect.height) * this.canvas.height;
        if (x < this.canvas.width * 0.45 && stick.id === null) {
          stick.id = t.identifier; stick.cx = x; stick.cy = y;
        } else if (y > this.canvas.height * 0.62) {
          if (x > this.canvas.width * 0.86) { buttons.shoot = true; this.touchEdges.add('shoot'); }
          else if (x > this.canvas.width * 0.72) { buttons.pass = true; this.touchEdges.add('pass'); }
          else if (x > this.canvas.width * 0.58) { buttons.sprint = true; }
        }
      }
      event.preventDefault();
    };
    const onMove = (event) => {
      const rect = this.canvas.getBoundingClientRect();
      for (const t of event.changedTouches) {
        if (t.identifier !== stick.id) continue;
        const x = ((t.clientX - rect.left) / rect.width) * this.canvas.width;
        const y = ((t.clientY - rect.top) / rect.height) * this.canvas.height;
        const dx = (x - stick.cx) / 60;
        const dy = (y - stick.cy) / 60;
        const len = Math.hypot(dx, dy) || 1;
        const cap = Math.min(1, len);
        this.touch.moveX = (dx / len) * cap;
        this.touch.moveY = (dy / len) * cap;
      }
      event.preventDefault();
    };
    const onEnd = (event) => {
      for (const t of event.changedTouches) {
        if (t.identifier === stick.id) {
          stick.id = null;
          this.touch.moveX = 0;
          this.touch.moveY = 0;
        }
      }
      buttons.pass = buttons.shoot = buttons.sprint = false;
      this.touch.pass = this.touch.shoot = this.touch.sprint = false;
      event.preventDefault();
    };
    this.canvas.addEventListener('touchstart', onStart, { passive: false });
    this.canvas.addEventListener('touchmove', onMove, { passive: false });
    this.canvas.addEventListener('touchend', onEnd, { passive: false });
    this.canvas.addEventListener('touchcancel', onEnd, { passive: false });
    this._touchButtons = buttons;
  }

  #held(action) {
    return KEYMAP[action].some((code) => this.down.has(code));
  }

  #edged(action) {
    return KEYMAP[action].some((code) => this.edges.has(code)) || this.touchEdges.has(action);
  }

  /** One frame of intent. Call once per tick, after the match has read it. */
  read() {
    const pad = this.#pollGamepad();
    const moveX = (this.#held('right') ? 1 : 0) - (this.#held('left') ? 1 : 0) + this.touch.moveX + pad.moveX;
    const moveY = (this.#held('down') ? 1 : 0) - (this.#held('up') ? 1 : 0) + this.touch.moveY + pad.moveY;
    const len = Math.hypot(moveX, moveY);
    const frame = {
      moveX: len > 1 ? moveX / len : moveX,
      moveY: len > 1 ? moveY / len : moveY,
      sprint: this.#held('sprint') || this.touch.sprint || pad.sprint,
      pass: this.#edged('pass') || pad.pass,
      shoot: this.#edged('shoot') || pad.shoot,
      switchPlayer: this.#edged('switchPlayer') || pad.switchPlayer,
      pause: this.#edged('pause') || pad.pause,
      confirm: this.#edged('confirm') || pad.confirm,
      up: this.#edged('up') || pad.up,
      down: this.#edged('down') || pad.down,
      anyKey: this.edges.size > 0 || pad.any,
    };
    // Touch buttons are level-triggered for sprint, edge for the rest.
    this.touch.sprint = this._touchButtons.sprint;
    return frame;
  }

  // A standard-mapping gamepad, polled per frame: left stick or d-pad to
  // move, A pass, X shoot, B switch, shoulder sprint, start pause. Button
  // edges are tracked against last frame so a held button fires once.
  #pollGamepad() {
    const idle = { moveX: 0, moveY: 0, sprint: false, pass: false, shoot: false, switchPlayer: false, pause: false, confirm: false, up: false, down: false, any: false };
    if (typeof navigator === 'undefined' || !navigator.getGamepads) return idle;
    const pad = [...navigator.getGamepads()].find((p) => p && p.connected);
    if (!pad) return idle;
    const dead = (v) => (Math.abs(v) < 0.18 ? 0 : v);
    idle.moveX = dead(pad.axes[0] || 0) + ((pad.buttons[15]?.pressed ? 1 : 0) - (pad.buttons[14]?.pressed ? 1 : 0));
    idle.moveY = dead(pad.axes[1] || 0) + ((pad.buttons[13]?.pressed ? 1 : 0) - (pad.buttons[12]?.pressed ? 1 : 0));
    const now = pad.buttons.map((b) => !!b?.pressed);
    const was = this._padPrev || [];
    const edge = (i) => now[i] && !was[i];
    idle.pass = edge(0);
    idle.shoot = edge(2);
    idle.switchPlayer = edge(1);
    idle.confirm = edge(0) || edge(9);
    idle.pause = edge(9);
    idle.up = edge(12);
    idle.down = edge(13);
    idle.sprint = !!(pad.buttons[5]?.pressed || pad.buttons[7]?.pressed);
    idle.any = now.some((b, i) => b && !was[i]);
    this._padPrev = now;
    return idle;
  }

  /** Clear the edge sets once the frame has been consumed. */
  flush() {
    this.edges.clear();
    this.touchEdges.clear();
  }
}
