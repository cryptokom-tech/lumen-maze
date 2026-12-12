// Lumen Maze — keyboard and mouse input.
// One clear job: turn keys and clicks into game intents (move, pause, buttons).

export const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.held = new Set(); // currently held movement codes
    this.pressed = []; // keys tapped since last poll
    this.click = null; // {x, y} canvas coords of the latest click, consumed on read
    this.mouse = { x: 0, y: 0 };
    this.onKey = null; // (code) => void, for menu shortcuts

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) {
        this.pressed.push(e.code);
        if (this.onKey) this.onKey(e.code);
      }
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.held.clear());

    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    canvas.addEventListener('click', (e) => {
      const r = canvas.getBoundingClientRect();
      this.click = {
        x: ((e.clientX - r.left) / r.width) * canvas.width,
        y: ((e.clientY - r.top) / r.height) * canvas.height,
      };
    });
  }

  // Direction currently held, or null. Priority follows the most recent key.
  moveDir() {
    const held = [...this.held].reverse();
    for (const code of held) {
      if (KEYS.up.includes(code)) return { dx: 0, dy: -1 };
      if (KEYS.down.includes(code)) return { dx: 0, dy: 1 };
      if (KEYS.left.includes(code)) return { dx: -1, dy: 0 };
      if (KEYS.right.includes(code)) return { dx: 1, dy: 0 };
    }
    return null;
  }

  // Keys tapped since the last call (clears the queue).
  takePressed() {
    const out = this.pressed;
    this.pressed = [];
    return out;
  }

  // Latest click since the last call, or null.
  takeClick() {
    const out = this.click;
    this.click = null;
    return out;
  }
}
