// Lumen Maze — configuration: level shapes, palette, tuning.
// One clear job: every number the rest of the game tunes against lives here.

export const TILE = 34; // pixels per maze cell on the main canvas
export const VIEW_COLS = 25; // how many cells fit across the play area
export const VIEW_ROWS = 17; // how many cells fit down the play area
export const CANVAS_W = 960;
export const CANVAS_H = 640;
export const HUD_H = 64;

// Five runs, each a bigger, busier maze than the last.
export const LEVELS = [
  { cols: 15, rows: 15, keys: 3, shards: 5, wisps: 2, wispSpeed: 2.2, name: 'First Light' },
  { cols: 19, rows: 19, keys: 3, shards: 6, wisps: 3, wispSpeed: 2.5, name: 'Ember Halls' },
  { cols: 23, rows: 23, keys: 4, shards: 7, wisps: 4, wispSpeed: 2.8, name: 'The Long Dark' },
  { cols: 27, rows: 27, keys: 4, shards: 8, wisps: 5, wispSpeed: 3.1, name: 'Wisp Warren' },
  { cols: 31, rows: 31, keys: 5, shards: 9, wisps: 6, wispSpeed: 3.4, name: 'The Last Gate' },
];

export const PLAYER_SPEED = 6.2; // cells per second while a key is held
export const REVEAL_RADIUS = 2; // fog-of-war sight radius, in cells
export const MAX_HEARTS = 3;

// Original palette: deep indigo night, warm amber lantern light.
export const PALETTE = {
  page: '#0b0e1d',
  floor: '#1b2140',
  floorSeen: '#141a33',
  floorLit: '#232c52',
  wall: '#3a4470',
  wallTop: '#4d5891',
  wallEdge: '#2a3160',
  fog: '#05060f',
  player: '#ffd166',
  playerGlow: '#ff9f1c',
  exitClosed: '#6c7bb8',
  exitOpen: '#7dffb0',
  exitRing: '#2ee66b',
  key: '#ffb703',
  shard: '#8ecae6',
  wisp: '#c77dff',
  wispEye: '#ffffff',
  heart: '#ef476f',
  text: '#f4f1de',
  muted: '#9aa3c7',
  gold: '#ffd166',
  panel: '#12172e',
  panelEdge: '#2e3766',
  button: '#2b3a6e',
  buttonHover: '#3b4d8f',
};

export const SOUND = { enabled: true };
