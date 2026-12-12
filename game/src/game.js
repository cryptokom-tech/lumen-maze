// Lumen Maze — game state and rules.
// One clear job: own the run (levels, timer, steps, hearts, keys, wisps, fog)
// and advance it one frame at a time. Rendering lives in render.js.

import { LEVELS, MAX_HEARTS, PLAYER_SPEED, REVEAL_RADIUS } from './config.js';
import { generateMaze, isFloor, pathLength } from './maze.js';
import { sfx } from './audio.js';

export const PHASE = {
  TITLE: 'title',
  PLAYING: 'playing',
  PAUSED: 'paused',
  LEVEL_DONE: 'level_done',
  GAME_OVER: 'game_over',
  VICTORY: 'victory',
};

export class Game {
  constructor(seed) {
    this.seed = seed;
    this.levelIndex = 0;
    this.phase = PHASE.TITLE;
    this.totalTime = 0;
    this.totalSteps = 0;
    this.totalShards = 0;
    this.runStartAt = 0;
    this.level = null;
    this.maze = null;
    this.player = null; // {cx, cy, px, py, tx, ty} cells + pixel pos
    this.wisps = []; // {x, y, px, py, dir, speed, path}
    this.explored = null; // rows of cols, bool
    this.hearts = MAX_HEARTS;
    this.levelTime = 0;
    this.levelSteps = 0;
    this.levelShards = 0;
    this.exitOpen = false;
    this.message = '';
    this.messageUntil = 0;
    this.now = 0; // seconds since page load, advanced by tick()
    this.particles = []; // {x, y, vx, vy, life, color, size}
    this.clickTarget = null; // {x, y} cell the mouse asked for
    this.lastBumpAt = 0;
    this.prepareLevel(0);
  }

  prepareLevel(index) {
    this.levelIndex = index;
    this.level = LEVELS[index];
    this.maze = generateMaze(this.level.cols, this.level.rows, this.seed + index * 101, this.level);
    this.explored = Array.from({ length: this.maze.rows }, () => new Array(this.maze.cols).fill(false));
    this.player = {
      cx: this.maze.start.x, cy: this.maze.start.y,
      px: this.maze.start.x, py: this.maze.start.y,
      tx: this.maze.start.x, ty: this.maze.start.y,
    };
    this.wisps = this.maze.wispSpawns.map((s, i) => ({
      x: s.x, y: s.y, px: s.x, py: s.y,
      dir: i % 2 === 0 ? { dx: 1, dy: 0 } : { dx: 0, dy: 1 },
      speed: this.level.wispSpeed, turnAt: 0,
    }));
    this.hearts = MAX_HEARTS;
    this.levelTime = 0;
    this.levelSteps = 0;
    this.levelShards = 0;
    this.exitOpen = false;
    this.clickTarget = null;
    this.revealAround(this.player.cx, this.player.cy);
  }

  startRun() {
    this.totalTime = 0;
    this.totalSteps = 0;
    this.totalShards = 0;
    this.prepareLevel(0);
    this.phase = PHASE.PLAYING;
    sfx.click();
  }

  nextLevel() {
    if (this.levelIndex + 1 >= LEVELS.length) {
      this.phase = PHASE.VICTORY;
      sfx.win();
      return;
    }
    this.prepareLevel(this.levelIndex + 1);
    this.phase = PHASE.PLAYING;
    this.showMessage(`${this.level.name} — find ${this.level.keys} ember keys`, 3);
    sfx.unlocked();
  }

  restartLevel() {
    // A manual restart replays the level fresh: new maze, keys reset.
    this.prepareLevel(this.levelIndex);
    this.phase = PHASE.PLAYING;
    sfx.click();
  }

  showMessage(text, seconds) {
    this.message = text;
    this.messageUntil = this.now + seconds;
  }

  keysTaken() {
    return this.maze.keys.filter((k) => k.taken).length;
  }

  keysNeeded() {
    return this.level.keys;
  }

  revealAround(cx, cy) {
    const r = REVEAL_RADIUS;
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (x < 0 || y < 0 || x >= this.maze.cols || y >= this.maze.rows) continue;
        if (Math.abs(x - cx) + Math.abs(y - cy) <= r + 1) this.explored[y][x] = true;
      }
    }
  }

  exploredCount() {
    let n = 0;
    for (let y = 0; y < this.maze.rows; y++) {
      for (let x = 0; x < this.maze.cols; x++) {
        if (this.explored[y][x] && this.maze.grid[y][x] === 0) n++;
      }
    }
    return n;
  }

  exploredTotal() {
    let n = 0;
    for (const row of this.maze.grid) for (const c of row) if (c === 0) n++;
    return n;
  }

  // ---- movement ----

  tryStep(dx, dy) {
    const nx = this.player.cx + dx;
    const ny = this.player.cy + dy;
    if (!isFloor(this.maze, nx, ny)) {
      if (this.now - this.lastBumpAt > 0.25) {
        sfx.bump();
        this.lastBumpAt = this.now;
      }
      return false;
    }
    this.player.cx = nx;
    this.player.cy = ny;
    this.player.tx = nx;
    this.player.ty = ny;
    this.levelSteps++;
    this.totalSteps++;
    sfx.step();
    this.revealAround(nx, ny);
    this.collectAt(nx, ny);
    return true;
  }

  collectAt(x, y) {
    for (const k of this.maze.keys) {
      if (!k.taken && k.x === x && k.y === y) {
        k.taken = true;
        sfx.key();
        this.burst(x, y, '#ffb703', 14);
        if (this.keysTaken() >= this.keysNeeded()) {
          this.exitOpen = true;
          this.showMessage('The gate is open — run for the green exit!', 3);
          sfx.unlocked();
        } else {
          this.showMessage(`Ember key ${this.keysTaken()} of ${this.keysNeeded()}`, 2);
        }
      }
    }
    for (const s of this.maze.shards) {
      if (!s.taken && s.x === x && s.y === y) {
        s.taken = true;
        this.levelShards++;
        this.totalShards++;
        sfx.shard();
        this.burst(x, y, '#8ecae6', 8);
      }
    }
    if (this.exitOpen && x === this.maze.exit.x && y === this.maze.exit.y) {
      this.phase = PHASE.LEVEL_DONE;
      sfx.win();
      this.burst(x, y, '#7dffb0', 30);
    }
  }

  burst(cx, cy, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1 + Math.random() * 3;
      this.particles.push({
        x: cx + 0.5, y: cy + 0.5,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        life: 0.6 + Math.random() * 0.5, color, size: 2 + Math.random() * 3,
      });
    }
  }

  hurtByWisp() {
    this.hearts--;
    sfx.hurt();
    this.burst(this.player.cx, this.player.cy, '#ef476f', 20);
    if (this.hearts <= 0) {
      this.phase = PHASE.GAME_OVER;
      return;
    }
    // A wrong turn costs something: back to the entrance, timer still running.
    this.player.cx = this.maze.start.x;
    this.player.cy = this.maze.start.y;
    this.player.px = this.maze.start.x;
    this.player.py = this.maze.start.y;
    this.player.tx = this.maze.start.x;
    this.player.ty = this.maze.start.y;
    this.clickTarget = null;
    this.showMessage('A wisp caught you! Back to the entrance.', 2.5);
  }

  // ---- wisps ----

  updateWisps(dt) {
    for (const w of this.wisps) {
      // Glide along the current corridor; turn at junctions or dead ends.
      const ahead = { x: w.x + w.dir.dx, y: w.y + w.dir.dy };
      let blocked = !isFloor(this.maze, ahead.x, ahead.y);
      if (blocked || w.turnAt <= this.now) {
        const options = [[1, 0], [-1, 0], [0, 1], [0, -1]]
          .map(([dx, dy]) => ({ dx, dy }))
          .filter((d) => !(d.dx === -w.dir.dx && d.dy === -w.dir.dy))
          .filter((d) => isFloor(this.maze, w.x + d.dx, w.y + d.dy));
        if (options.length > 0 && (blocked || Math.random() < 0.35)) {
          w.dir = options[Math.floor(Math.random() * options.length)];
        } else if (blocked) {
          w.dir = { dx: -w.dir.dx, dy: -w.dir.dy };
        }
        w.turnAt = this.now + 0.8 + Math.random() * 1.2;
      }
      const step = w.speed * dt;
      const tx = w.x + w.dir.dx;
      const ty = w.y + w.dir.dy;
      w.px += w.dir.dx * step;
      w.py += w.dir.dy * step;
      // Snap when the wisp crosses into the next cell.
      if ((w.dir.dx === 1 && w.px >= tx) || (w.dir.dx === -1 && w.px <= tx) ||
          (w.dir.dy === 1 && w.py >= ty) || (w.dir.dy === -1 && w.py <= ty)) {
        w.x = tx;
        w.y = ty;
        w.px = tx;
        w.py = ty;
      }
      // Touching a wisp hurts.
      const ddx = w.px - this.player.px;
      const ddy = w.py - this.player.py;
      if (ddx * ddx + ddy * ddy < 0.45) this.hurtByWisp();
    }
  }

  // ---- frame ----

  tick(dt, input) {
    this.now += dt;
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    if (this.phase === PHASE.PLAYING) {
      this.levelTime += dt;
      this.totalTime += dt;

      // Smooth pixel position chases the target cell.
      const speed = PLAYER_SPEED * dt;
      const dx = this.player.tx - this.player.px;
      const dy = this.player.ty - this.player.py;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.001) {
        const move = Math.min(speed, dist);
        this.player.px += (dx / dist) * move;
        this.player.py += (dy / dist) * move;
      } else {
        // Arrived: take the next queued step.
        const dir = input.moveDir();
        if (dir) {
          this.tryStep(dir.dx, dir.dy);
        } else if (this.clickTarget) {
          const cx = this.player.cx;
          const cy = this.player.cy;
          const stepX = Math.sign(this.clickTarget.x - cx);
          const stepY = Math.sign(this.clickTarget.y - cy);
          if (stepX === 0 && stepY === 0) {
            this.clickTarget = null;
          } else if (stepX !== 0 && isFloor(this.maze, cx + stepX, cy)) {
            this.tryStep(stepX, 0);
          } else if (stepY !== 0 && isFloor(this.maze, cx, cy + stepY)) {
            this.tryStep(0, stepY);
          } else if (stepX !== 0 && stepY !== 0 && isFloor(this.maze, cx, cy + stepY)) {
            this.tryStep(0, stepY);
          } else {
            this.clickTarget = null; // clicked past a wall: stop walking there
          }
        }
      }

      if (!this.staging) this.updateWisps(dt);
    }
  }

  // Distance hint for the HUD: shortest path from player to the exit.
  hintDistance() {
    return pathLength(this.maze, { x: this.player.cx, y: this.player.cy }, this.maze.exit);
  }

  formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
}
