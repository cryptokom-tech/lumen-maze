// Lumen Maze — bootstrap: wire the canvas, input, game and renderer together.
// One clear job: start the loop, own the menu shortcuts, and keep time.

import { CANVAS_W, CANVAS_H } from './config.js';
import { Game, PHASE } from './game.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { applyShot } from './shots.js';
import { setMuted, isMuted, unlockAudio, sfx } from './audio.js';

const params = new URLSearchParams(window.location.search);
const seed = Number.parseInt(params.get('seed') || '7', 10) || 7;
const shot = params.get('shot');

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const game = new Game(seed);
const input = new Input(canvas);
const renderer = new Renderer(canvas);
renderer.onMute = () => {
  setMuted(!isMuted());
  sfx.click();
};

// Screenshot states are applied once, before the first frame. While a shot
// is staged the wisps hold still, so the posed moment survives the wait
// before the screenshot is taken; real play is unaffected.
applyShot(game, shot);
game.staging = Boolean(shot);

// Debug handle for play-testing (read-only inspection from the console).
window.__lumen = { game, input, renderer };

// Menu shortcuts: Enter to advance, R to restart, Esc to pause, M to mute.
input.onKey = (code) => {
  unlockAudio();
  if (code === 'KeyM') {
    setMuted(!isMuted());
    return;
  }
  if (code === 'Escape') {
    if (game.phase === PHASE.PLAYING) game.phase = PHASE.PAUSED;
    else if (game.phase === PHASE.PAUSED) game.phase = PHASE.PLAYING;
    return;
  }
  if (code === 'KeyR') {
    if (game.phase === PHASE.PLAYING || game.phase === PHASE.PAUSED ||
        game.phase === PHASE.LEVEL_DONE || game.phase === PHASE.GAME_OVER) {
      game.restartLevel();
    }
    return;
  }
  if (code === 'Enter' || code === 'Space') {
    if (game.phase === PHASE.TITLE) game.startRun();
    else if (game.phase === PHASE.LEVEL_DONE) game.nextLevel();
    else if (game.phase === PHASE.GAME_OVER) game.restartLevel();
    else if (game.phase === PHASE.VICTORY) game.startRun();
  }
};

canvas.addEventListener('pointerdown', unlockAudio, { once: true });

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  // Menu keys pressed since the last frame.
  for (const code of input.takePressed()) {
    if (input.onKey) {
      // onKey already ran on keydown; takePressed only drains the queue here.
      void code;
    }
  }
  // Click-to-move needs the canvas-space click translated in the renderer,
  // so clicks are consumed inside renderer.draw().
  game.tick(dt, input);
  renderer.draw(game, input);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
