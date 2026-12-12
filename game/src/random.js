// Lumen Maze — seeded random numbers.
// One clear job: deterministic randomness so a screenshot seed replays the same maze.

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    // mulberry32
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(rng, arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}
