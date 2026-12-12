// Lumen Maze — maze generation and placement.
// One clear job: carve a perfect maze (recursive backtracker) and place the
// start, the locked exit, ember keys, star shards and patrolling wisps.

import { makeRng, shuffle } from './random.js';

// Cell types
export const WALL = 1;
export const FLOOR = 0;

// A maze is { cols, rows, grid, start, exit, keys, shards, wisps, deadEnds }.
// grid is rows of cols, 1 = wall, 0 = floor. Coordinates are {x, y} in cells.
export function generateMaze(cols, rows, seed, level) {
  const rng = makeRng(seed);
  // Force odd dimensions so the carver's 2-step walk stays on the grid.
  const w = cols % 2 === 0 ? cols + 1 : cols;
  const h = rows % 2 === 0 ? rows + 1 : rows;
  const grid = Array.from({ length: h }, () => new Array(w).fill(WALL));

  const carve = (cx, cy) => {
    grid[cy][cx] = FLOOR;
    const dirs = shuffle(rng, [[2, 0], [-2, 0], [0, 2], [0, -2]]);
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx > 0 && nx < w - 1 && ny > 0 && ny < h - 1 && grid[ny][nx] === WALL) {
        grid[cy + dy / 2][cx + dx / 2] = FLOOR;
        carve(nx, ny);
      }
    }
  };
  carve(1, 1);

  // Knock a few extra loops open so routes are not all dead ends.
  const loops = Math.floor((w * h) / 90);
  for (let i = 0; i < loops; i++) {
    const x = 1 + Math.floor(rng() * (w - 2));
    const y = 1 + Math.floor(rng() * (h - 2));
    if (grid[y][x] === WALL) {
      const horiz = grid[y][x - 1] === FLOOR && grid[y][x + 1] === FLOOR;
      const vert = grid[y - 1] && grid[y - 1][x] === FLOOR && grid[y + 1] && grid[y + 1][x] === FLOOR;
      if (horiz || vert) grid[y][x] = FLOOR;
    }
  }

  const floors = [];
  const deadEnds = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (grid[y][x] !== FLOOR) continue;
      floors.push({ x, y });
      const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(
        ([dx, dy]) => grid[y + dy][x + dx] === FLOOR,
      ).length;
      if (open === 1) deadEnds.push({ x, y });
    }
  }

  const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
  const start = { x: 1, y: 1 };
  // The exit is the floor cell farthest from the start: worth finding.
  let exit = floors[0];
  for (const f of floors) if (dist(f, start) > dist(exit, start)) exit = f;

  // Keys hide far from the start and from each other, so the run must explore.
  const far = floors
    .filter((f) => dist(f, start) > (w + h) / 3 && dist(f, exit) > 4)
    .sort((a, b) => dist(b, start) - dist(a, start));
  const keys = [];
  for (const f of far) {
    if (keys.length >= level.keys) break;
    if (keys.every((k) => dist(k, f) > 5)) keys.push({ ...f, taken: false });
  }
  // Fallback: any far floor cell will do.
  for (const f of far) {
    if (keys.length >= level.keys) break;
    if (!keys.some((k) => k.x === f.x && k.y === f.y)) keys.push({ ...f, taken: false });
  }

  const used = new Set([`${start.x},${start.y}`, `${exit.x},${exit.y}`, ...keys.map((k) => `${k.x},${k.y}`)]);
  const free = floors.filter((f) => !used.has(`${f.x},${f.y}`) && dist(f, start) > 3);
  shuffle(rng, free);
  const shards = free.slice(0, level.shards).map((f) => ({ ...f, taken: false }));

  // Wisps patrol the long corridors: pick floor cells far from the start.
  const wispSpawns = shuffle(
    rng,
    floors.filter((f) => dist(f, start) > (w + h) / 4 && !used.has(`${f.x},${f.y}`)),
  ).slice(0, level.wisps);

  return { cols: w, rows: h, grid, start, exit, keys, shards, wispSpawns, deadEnds };
}

export function isFloor(maze, x, y) {
  return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows && maze.grid[y][x] === FLOOR;
}

// Breadth-first shortest path length between two cells (for the HUD's hint).
export function pathLength(maze, from, to) {
  const seen = new Set([`${from.x},${from.y}`]);
  const queue = [{ ...from, d: 0 }];
  while (queue.length > 0) {
    const cur = queue.shift();
    if (cur.x === to.x && cur.y === to.y) return cur.d;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (isFloor(maze, nx, ny) && !seen.has(key)) {
        seen.add(key);
        queue.push({ x: nx, y: ny, d: cur.d + 1 });
      }
    }
  }
  return -1;
}
