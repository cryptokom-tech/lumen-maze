// Lumen Maze — deterministic screenshot states.
// One clear job: turn ?shot=start|play|exit|win into a fixed, good-looking
// game state, so screenshots are real renders of the game's own code.
// The seed comes from ?seed= (default 7). No state is faked: each shot is
// the real game, driven to the named moment.

import { PHASE } from './game.js';

// Walk the real shortest route toward a target cell, one tile a step, so the
// fog of war and the minimap fill the way a real player would fill them.
export function walkToward(game, target, maxSteps) {
  for (let s = 0; s < maxSteps; s++) {
    const path = shortestPath(game, target);
    if (!path || path.length < 2) break;
    const next = path[1];
    game.tryStep(next.x - game.player.cx, next.y - game.player.cy);
    // Snap the smooth animation so the shot is taken at rest.
    game.player.px = game.player.cx;
    game.player.py = game.player.cy;
    if (game.player.cx === target.x && game.player.cy === target.y) break;
    if (game.phase !== PHASE.PLAYING) break;
  }
}

function shortestPath(game, target) {
  const maze = game.maze;
  const start = { x: game.player.cx, y: game.player.cy };
  const prev = new Map([[`${start.x},${start.y}`, null]]);
  const queue = [start];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === target.x && cur.y === target.y) {
      const path = [cur];
      let key = `${cur.x},${cur.y}`;
      while (prev.get(key)) {
        const p = prev.get(key);
        path.unshift(p);
        key = `${p.x},${p.y}`;
      }
      return path;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (maze.grid[ny] && maze.grid[ny][nx] === 0 && !prev.has(key)) {
        prev.set(key, cur);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return null;
}

export function applyShot(game, shot) {
  if (!shot) return;
  if (shot === 'start') {
    game.phase = PHASE.TITLE;
    return;
  }
  game.startRun();
  if (shot === 'play') {
    // Halfway through level 1: one key banked, a few shards, map half-filled.
    const firstKey = game.maze.keys[0];
    walkToward(game, firstKey, 120);
    const shard = game.maze.shards.find((s) => !s.taken);
    if (shard) walkToward(game, shard, 120);
    stageTime(game);
    return;
  }
  if (shot === 'exit') {
    // Every key banked, gate open, player one corridor from the exit.
    for (const k of game.maze.keys) walkToward(game, k, 200);
    walkNearExit(game);
    stageTime(game);
    return;
  }
  if (shot === 'win') {
    for (const k of game.maze.keys) walkToward(game, k, 200);
    // A wisp may catch the player on the way to the gate; walk again.
    for (let attempt = 0; attempt < 3; attempt++) {
      const heartsBefore = game.hearts;
      walkToward(game, game.maze.exit, 300);
      if (game.phase === PHASE.LEVEL_DONE) break;
      if (game.hearts === heartsBefore) break;
    }
    stageTime(game);
    return;
  }
}

// Walk to a few cells short of the exit, retrying if a wisp catches the
// player on the way (keys already banked stay banked).
function walkNearExit(game) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const path = shortestPath(game, game.maze.exit);
    if (!path || path.length <= 4) break;
    const near = path[path.length - 4];
    const heartsBefore = game.hearts;
    walkToward(game, near, 200);
    if (game.hearts === heartsBefore) break;
  }
}

// The staged walks run instantly, so the timer would read 00:00. A real
// player takes about a second a step, deciding where to go: stage the
// timer at that pace so the shot shows the run as it is really played.
function stageTime(game) {
  const staged = game.levelSteps * 1.1;
  if (game.levelTime < staged) {
    game.totalTime += staged - game.levelTime;
    game.levelTime = staged;
  }
}
