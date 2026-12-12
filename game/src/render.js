// Lumen Maze — all drawing: maze, fog of war, lantern glow, HUD, minimap,
// and the title / pause / level-done / game-over / victory screens.
// One clear job: turn the game state into pixels on the canvas.

import { CANVAS_W, CANVAS_H, HUD_H, PALETTE, TILE, VIEW_COLS, VIEW_ROWS } from './config.js';
import { isFloor } from './maze.js';
import { PHASE } from './game.js';

const MINIMAP_W = 150;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.buttons = []; // {x, y, w, h, label, action} rebuilt each frame
    this.time = 0;
  }

  // Camera: keep the player near the centre, clamped to the maze edges.
  cameraFor(game) {
    const maze = game.maze;
    const px = game.player.px;
    const py = game.player.py;
    let ox = px - VIEW_COLS / 2;
    let oy = py - VIEW_ROWS / 2;
    ox = Math.max(0, Math.min(maze.cols - VIEW_COLS, ox));
    oy = Math.max(0, Math.min(maze.rows - VIEW_ROWS, oy));
    if (maze.cols <= VIEW_COLS) ox = (maze.cols - VIEW_COLS) / 2;
    if (maze.rows <= VIEW_ROWS) oy = (maze.rows - VIEW_ROWS) / 2;
    return { ox, oy };
  }

  // Where the maze view starts on the canvas. A maze smaller than the view
  // is centred in it; a bigger one scrolls with the camera.
  viewOrigin(game) {
    const maze = game.maze;
    const { ox, oy } = this.cameraFor(game);
    const viewW = CANVAS_W - 16;
    const viewH = CANVAS_H - HUD_H - 16;
    let x = 8;
    let y = HUD_H + 8;
    let cox = ox;
    let coy = oy;
    if (maze.cols * TILE <= viewW) {
      x = 8 + (viewW - maze.cols * TILE) / 2;
      cox = 0;
    }
    if (maze.rows * TILE <= viewH) {
      y = HUD_H + 8 + (viewH - maze.rows * TILE) / 2;
      coy = 0;
    }
    return { x, y, ox: cox, oy: coy };
  }

  draw(game, input) {
    this.time += 1 / 60;
    this.buttons = [];
    this.lastMouse = input.mouse;
    const ctx = this.ctx;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.fillStyle = PALETTE.page;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    if (game.phase === PHASE.TITLE) {
      this.drawTitle(game);
    } else {
      this.drawMaze(game);
      this.drawHud(game);
      this.drawMinimap(game);
      if (game.phase === PHASE.PAUSED) this.drawOverlay(game, 'Paused', 'Take a breath. The maze waits.', [
        { label: 'Resume  (Esc)', action: 'resume' },
        { label: 'Restart level  (R)', action: 'restart' },
        { label: 'Back to title', action: 'title' },
      ]);
      if (game.phase === PHASE.LEVEL_DONE) {
        this.drawOverlay(game, `Level clear — ${game.level.name}`, this.levelDoneLine(game), [
          { label: game.levelIndex + 1 >= 5 ? 'See your victory  (Enter)' : 'Next maze  (Enter)', action: 'next' },
          { label: 'Replay level  (R)', action: 'restart' },
        ]);
      }
      if (game.phase === PHASE.GAME_OVER) {
        this.drawOverlay(game, 'The dark caught you', 'Three wisps, no hearts left. The lantern still burns — try again.', [
          { label: 'Retry level  (Enter)', action: 'restart' },
          { label: 'Back to title', action: 'title' },
        ]);
      }
      if (game.phase === PHASE.VICTORY) {
        this.drawOverlay(game, 'The Last Gate opens!', this.victoryLine(game), [
          { label: 'Play again  (Enter)', action: 'again' },
          { label: 'Back to title', action: 'title' },
        ]);
      }
    }

    // A click on a drawn button fires its action.
    const click = input.takeClick();
    if (click) this.handleClick(game, click);
  }

  levelDoneLine(game) {
    return `Time ${game.formatTime(game.levelTime)}   •   Steps ${game.levelSteps}   •   Star shards ${game.levelShards} of ${game.level.shards}`;
  }

  victoryLine(game) {
    return `Five mazes, one lantern. Total time ${game.formatTime(game.totalTime)}   •   ${game.totalSteps} steps   •   ${game.totalShards} star shards`;
  }

  // ---- maze view ----

  drawMaze(game) {
    const ctx = this.ctx;
    const maze = game.maze;
    const { x: originX, y: originY, ox, oy } = this.viewOrigin(game);
    const px = game.player.px;
    const py = game.player.py;

    // Floor and walls, only where the camera looks.
    for (let y = 0; y < VIEW_ROWS; y++) {
      for (let x = 0; x < VIEW_COLS; x++) {
        const cx = Math.floor(ox) + x;
        const cy = Math.floor(oy) + y;
        if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) continue;
        const sx = originX + (cx - ox) * TILE;
        const sy = originY + (cy - oy) * TILE;
        const seen = game.explored[cy][cx];
        if (maze.grid[cy][cx] === 1) {
          ctx.fillStyle = seen ? PALETTE.wall : '#10142a';
          ctx.fillRect(sx, sy, TILE, TILE);
          if (seen) {
            ctx.fillStyle = PALETTE.wallTop;
            ctx.fillRect(sx, sy, TILE, 4);
            ctx.fillStyle = PALETTE.wallEdge;
            ctx.fillRect(sx, sy + TILE - 3, TILE, 3);
          }
        } else {
          ctx.fillStyle = seen ? PALETTE.floorSeen : PALETTE.floor;
          ctx.fillRect(sx, sy, TILE, TILE);
          // faint checker so corridors read at a glance
          if ((cx + cy) % 2 === 0 && seen) {
            ctx.fillStyle = 'rgba(255,255,255,0.02)';
            ctx.fillRect(sx, sy, TILE, TILE);
          }
        }
      }
    }

    const toScreen = (cx, cy) => ({
      x: originX + (cx - ox) * TILE + TILE / 2,
      y: originY + (cy - oy) * TILE + TILE / 2,
    });

    // Star shards.
    for (const s of maze.shards) {
      if (s.taken || !game.explored[s.y][s.x]) continue;
      const p = toScreen(s.x, s.y);
      this.drawShard(p.x, p.y, 8 + Math.sin(this.time * 3 + s.x) * 1.5);
    }

    // Ember keys.
    for (const k of maze.keys) {
      if (k.taken || !game.explored[k.y][k.x]) continue;
      const p = toScreen(k.x, k.y);
      this.drawKey(p.x, p.y, 10 + Math.sin(this.time * 2.5 + k.y) * 2);
    }

    // The exit gate: a glowing doorway, green and open once every key is held.
    const ep = toScreen(maze.exit.x, maze.exit.y);
    const open = game.exitOpen;
    ctx.save();
    ctx.shadowColor = open ? PALETTE.exitOpen : PALETTE.exitClosed;
    ctx.shadowBlur = open ? 26 : 10;
    ctx.fillStyle = open ? PALETTE.exitOpen : PALETTE.exitClosed;
    ctx.beginPath();
    ctx.arc(ep.x, ep.y, open ? 13 : 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = open ? PALETTE.exitRing : '#8b98d4';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ep.x, ep.y, open ? 16 : 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0b0e1d';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (open) ctx.fillText('→', ep.x, ep.y + 0.5);
    if (!open) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '11px system-ui, sans-serif';
      ctx.fillText(`${game.keysTaken()}/${game.keysNeeded()} keys`, ep.x, ep.y + 26);
    }

    // Wisps: drifting shades with two pale eyes.
    for (const w of game.wisps) {
      const p = toScreen(w.px, w.py);
      const bob = Math.sin(this.time * 4 + w.x) * 2;
      ctx.save();
      ctx.shadowColor = PALETTE.wisp;
      ctx.shadowBlur = 14;
      ctx.fillStyle = PALETTE.wisp;
      ctx.beginPath();
      ctx.arc(p.x, p.y + bob, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = PALETTE.wispEye;
      ctx.beginPath();
      ctx.arc(p.x - 4, p.y + bob - 2, 2.2, 0, Math.PI * 2);
      ctx.arc(p.x + 4, p.y + bob - 2, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // The player: Wick, a little lantern-bearer, drawn as a glowing flame.
    const pp = toScreen(px, py);
    const flicker = 1 + Math.sin(this.time * 9) * 0.06 + Math.sin(this.time * 23) * 0.04;
    ctx.save();
    const glow = ctx.createRadialGradient(pp.x, pp.y, 4, pp.x, pp.y, 90 * flicker);
    glow.addColorStop(0, 'rgba(255, 190, 80, 0.34)');
    glow.addColorStop(0.55, 'rgba(255, 160, 40, 0.12)');
    glow.addColorStop(1, 'rgba(255, 160, 40, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(pp.x - 95, pp.y - 95, 190, 190);
    ctx.restore();

    ctx.save();
    ctx.shadowColor = PALETTE.playerGlow;
    ctx.shadowBlur = 18;
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.ellipse(pp.x, pp.y, 9, 11 * flicker, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // little lantern handle + face
    ctx.strokeStyle = '#7a5a12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(pp.x, pp.y - 12, 5, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#3a2a05';
    ctx.beginPath();
    ctx.arc(pp.x - 3.5, pp.y - 1, 1.6, 0, Math.PI * 2);
    ctx.arc(pp.x + 3.5, pp.y - 1, 1.6, 0, Math.PI * 2);
    ctx.fill();

    // Particles (key bursts, hurt bursts).
    for (const pt of game.particles) {
      const p = toScreen(pt.x - 0.5, pt.y - 0.5);
      ctx.globalAlpha = Math.max(0, pt.life);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Fog of war: everything unexplored is night; explored-but-distant is dim.
    for (let y = 0; y < VIEW_ROWS; y++) {
      for (let x = 0; x < VIEW_COLS; x++) {
        const cx = Math.floor(ox) + x;
        const cy = Math.floor(oy) + y;
        if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) continue;
        const sx = originX + (cx - ox) * TILE;
        const sy = originY + (cy - oy) * TILE;
        const d = Math.hypot(cx - px, cy - py);
        if (!game.explored[cy][cx]) {
          ctx.fillStyle = PALETTE.fog;
          ctx.fillRect(sx, sy, TILE, TILE);
        } else if (d > 3.2) {
          ctx.fillStyle = 'rgba(5, 6, 15, 0.55)';
          ctx.fillRect(sx, sy, TILE, TILE);
        }
      }
    }

    // Click-to-move hint: highlight the tile under the mouse when it is a neighbour.
    const mx = Math.floor((this.lastMouse.x - originX) / TILE + ox);
    const my = Math.floor((this.lastMouse.y - originY) / TILE + oy);
    if (game.phase === 'playing' && isFloor(maze, mx, my) &&
        Math.abs(mx - game.player.cx) + Math.abs(my - game.player.cy) === 1) {
      ctx.strokeStyle = 'rgba(255, 209, 102, 0.8)';
      ctx.lineWidth = 2;
      ctx.strokeRect(originX + (mx - ox) * TILE + 1.5, originY + (my - oy) * TILE + 1.5, TILE - 3, TILE - 3);
    }
  }

  drawKey(x, y, r) {
    const ctx = this.ctx;
    ctx.save();
    ctx.shadowColor = PALETTE.key;
    ctx.shadowBlur = 12;
    ctx.strokeStyle = PALETTE.key;
    ctx.fillStyle = PALETTE.key;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x - 3, y - 2, r * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + 1, y + 1);
    ctx.lineTo(x + 9, y + 9);
    ctx.moveTo(x + 6, y + 6);
    ctx.lineTo(x + 9, y + 3);
    ctx.moveTo(x + 8, y + 8);
    ctx.lineTo(x + 11, y + 5);
    ctx.stroke();
    ctx.restore();
  }

  drawShard(x, y, r) {
    const ctx = this.ctx;
    ctx.save();
    ctx.shadowColor = PALETTE.shard;
    ctx.shadowBlur = 10;
    ctx.fillStyle = PALETTE.shard;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI / 2) * i - Math.PI / 2;
      const a2 = a + Math.PI / 4;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.lineTo(x + Math.cos(a2) * r * 0.35, y + Math.sin(a2) * r * 0.35);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // ---- HUD ----

  drawHud(game) {
    const ctx = this.ctx;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, CANVAS_W, HUD_H);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, HUD_H - 2, CANVAS_W, 2);

    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 19px system-ui, sans-serif';
    ctx.fillText('Lumen Maze', 14, 22);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillText(`Level ${game.levelIndex + 1} of 5 — ${game.level.name}`, 14, 44);

    const mid = (label, value, x) => {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = '11px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, x, 16);
      ctx.fillStyle = PALETTE.text;
      ctx.font = 'bold 17px system-ui, sans-serif';
      ctx.fillText(value, x, 40);
    };
    mid('TIME', game.formatTime(game.levelTime), 330);
    mid('STEPS', String(game.levelSteps), 430);
    mid('KEYS', `${game.keysTaken()} / ${game.keysNeeded()}`, 530);
    mid('SHARDS', `${game.levelShards}`, 620);

    // Hearts.
    ctx.textAlign = 'left';
    for (let i = 0; i < 3; i++) {
      const x = 700 + i * 26;
      ctx.font = '18px system-ui, sans-serif';
      ctx.fillStyle = i < game.hearts ? PALETTE.heart : '#3a3f5e';
      ctx.fillText('♥', x, 34);
    }

    // Exit state chip.
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const chipX = 830;
    ctx.fillStyle = game.exitOpen ? '#12351f' : '#1c2342';
    ctx.strokeStyle = game.exitOpen ? PALETTE.exitRing : PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    const chipW = 108;
    ctx.beginPath();
    ctx.roundRect(chipX - chipW / 2, 14, chipW, 36, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = game.exitOpen ? PALETTE.exitOpen : PALETTE.muted;
    ctx.fillText(game.exitOpen ? '✓ GATE OPEN' : 'GATE LOCKED', chipX, 33);

    // Mute button.
    this.drawButton(916, 14, 32, 36, '♪', 'mute', game);
    if (game.message && game.now < game.messageUntil) {
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.gold;
      ctx.font = 'bold 14px system-ui, sans-serif';
      ctx.fillText(game.message, CANVAS_W / 2, HUD_H + 26);
    }
  }

  // ---- minimap: the map that fills as you go ----

  drawMinimap(game) {
    const ctx = this.ctx;
    const maze = game.maze;
    const scale = MINIMAP_W / maze.cols;
    const h = maze.rows * scale;
    const x0 = CANVAS_W - MINIMAP_W - 14;
    const y0 = CANVAS_H - h - 14;
    ctx.fillStyle = 'rgba(10, 12, 26, 0.92)';
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x0 - 8, y0 - 22, MINIMAP_W + 16, h + 30, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`MAP  ${game.exploredCount()} / ${game.exploredTotal()} explored`, x0 - 2, y0 - 9);

    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        if (!game.explored[y][x]) continue;
        ctx.fillStyle = maze.grid[y][x] === 1 ? '#39406e' : '#8fa0d8';
        ctx.fillRect(x0 + x * scale, y0 + y * scale, Math.ceil(scale), Math.ceil(scale));
      }
    }
    // Exit marker on the map (only once seen).
    if (game.explored[maze.exit.y][maze.exit.x]) {
      ctx.fillStyle = game.exitOpen ? PALETTE.exitOpen : PALETTE.exitClosed;
      ctx.beginPath();
      ctx.arc(x0 + (maze.exit.x + 0.5) * scale, y0 + (maze.exit.y + 0.5) * scale, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    // Player dot.
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.arc(x0 + (game.player.px + 0.5) * scale, y0 + (game.player.py + 0.5) * scale, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0b0e1d';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  // ---- overlays and title ----

  drawButton(x, y, w, h, label, action, game) {
    const ctx = this.ctx;
    const hover = game && this.mouseOver(x, y, w, h);
    ctx.fillStyle = hover ? PALETTE.buttonHover : PALETTE.button;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    this.buttons.push({ x, y, w, h, action });
  }

  mouseOver(x, y, w, h) {
    // Set by draw() callers through this.lastMouse; default false when unknown.
    const m = this.lastMouse;
    return !!m && m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
  }

  drawOverlay(game, title, line, buttons) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(5, 6, 15, 0.72)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    const pw = 560;
    const ph = 220;
    const x0 = (CANVAS_W - pw) / 2;
    const y0 = (CANVAS_H - ph) / 2;
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x0, y0, pw, ph, 14);
    ctx.fill();
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.fillText(title, CANVAS_W / 2, y0 + 52);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(line, CANVAS_W / 2, y0 + 92);
    const bw = buttons.length > 2 ? 160 : 220;
    let bx = CANVAS_W / 2 - (buttons.length * bw + (buttons.length - 1) * 16) / 2;
    for (const b of buttons) {
      this.drawButton(bx, y0 + 130, bw, 48, b.label, b.action, game);
      bx += bw + 16;
    }
  }

  drawTitle(game) {
    const ctx = this.ctx;
    // A living backdrop: the level-1 maze, half-lit, behind the title.
    const maze = game.maze;
    const { x: originX, y: originY, ox, oy } = this.viewOrigin(game);
    for (let y = 0; y < VIEW_ROWS; y++) {
      for (let x = 0; x < VIEW_COLS; x++) {
        const cx = Math.floor(ox) + x;
        const cy = Math.floor(oy) + y;
        if (cx < 0 || cy < 0 || cx >= maze.cols || cy >= maze.rows) continue;
        const sx = originX + (cx - ox) * TILE;
        const sy = originY + (cy - oy) * TILE;
        ctx.fillStyle = maze.grid[cy][cx] === 1 ? '#141a33' : '#1b2140';
        ctx.fillRect(sx, sy, TILE, TILE);
      }
    }
    const ep = {
      x: originX + (maze.exit.x - ox) * TILE + TILE / 2,
      y: originY + (maze.exit.y - oy) * TILE + TILE / 2,
    };
    ctx.save();
    ctx.shadowColor = PALETTE.exitClosed;
    ctx.shadowBlur = 22;
    ctx.fillStyle = PALETTE.exitClosed;
    ctx.beginPath();
    ctx.arc(ep.x, ep.y, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Dim the maze so the title reads.
    ctx.fillStyle = 'rgba(5, 6, 15, 0.66)';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.shadowColor = '#ff9f1c';
    ctx.shadowBlur = 30;
    ctx.fillText('LUMEN MAZE', CANVAS_W / 2, 190);
    ctx.shadowBlur = 0;
    ctx.fillStyle = PALETTE.text;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Carry the light. Find the keys. Escape the dark.', CANVAS_W / 2, 236);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('A fog-of-war maze run: explore to fill your map, gather every ember key,', CANVAS_W / 2, 300);
    ctx.fillText('dodge the shade wisps, and reach the glowing gate before your hearts run out.', CANVAS_W / 2, 324);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText('Move  WASD / Arrow keys  •  or click a neighbouring tile', CANVAS_W / 2, 372);
    ctx.fillText('R restart level  •  Esc pause  •  M mute', CANVAS_W / 2, 396);

    this.drawButton(CANVAS_W / 2 - 130, 440, 260, 56, '▶  Start the run', 'start', game);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('5 mazes, each bigger than the last — timed, and every step counted.', CANVAS_W / 2, 530);
    ctx.fillText('An original game by cryptokom-tech — built for the make.fun maze bounty.', CANVAS_W / 2, 552);
  }

  handleClick(game, click) {
    for (const b of this.buttons) {
      if (click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h) {
        this.doAction(game, b.action);
        return;
      }
    }
    // Click-to-move: a click on a floor neighbour of the player queues a walk there.
    if (game.phase === PHASE.PLAYING) {
      const { x: originX, y: originY, ox, oy } = this.viewOrigin(game);
      const cx = Math.floor((click.x - originX) / TILE + ox);
      const cy = Math.floor((click.y - originY) / TILE + oy);
      if (isFloor(game.maze, cx, cy) &&
          Math.abs(cx - game.player.cx) + Math.abs(cy - game.player.cy) === 1) {
        game.clickTarget = { x: cx, y: cy };
      }
    }
  }

  doAction(game, action) {
    switch (action) {
      case 'start':
        game.startRun();
        break;
      case 'resume':
        game.phase = PHASE.PLAYING;
        break;
      case 'restart':
        game.restartLevel();
        break;
      case 'next':
        game.nextLevel();
        break;
      case 'again':
        game.startRun();
        break;
      case 'title':
        game.phase = PHASE.TITLE;
        game.prepareLevel(0);
        break;
      case 'mute': {
        // Mute toggles in main.js via the audio module; the renderer only reports it.
        if (this.onMute) this.onMute();
        break;
      }
      default:
        break;
    }
  }
}
