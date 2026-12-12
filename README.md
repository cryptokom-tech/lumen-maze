[![make.fun](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/cryptokom-tech/lumen-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/cryptokom-tech/lumen-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200)

# Lumen Maze

**Carry the light. Find the keys. Escape the dark.**

An original fog-of-war maze game for the [make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).
You are Wick, a little lantern-bearer lost in a dark maze. Explore to fill in your map,
gather every ember key to unlock the glowing gate, dodge the shade wisps that patrol
the corridors, and reach the exit — timed, and with every step counted.

## How to play

- **Move:** WASD / arrow keys, or click a neighbouring tile
- **Goal:** collect all ember keys, then reach the green exit gate
- **Watch out:** touching a shade wisp costs a heart and sends you back to the entrance
- **Extras:** star shards are worth collecting; the minimap fills in as you explore
- **Keys:** `R` restart level · `Esc` pause · `M` mute

Five mazes, each bigger and busier than the last, with more keys, more wisps, and
longer corridors. A run is timed and counted: time, steps, keys, shards and hearts
are all on the HUD, and the level-clear screen reports your time and step count.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

The game is plain static files under `game/` — no build step, no network requests,
no libraries. Sounds are synthesized live with WebAudio; there are no audio files.

## Layout

- `game/index.html` — the page
- `game/src/config.js` — levels, palette, tuning
- `game/src/random.js` — seeded random numbers
- `game/src/maze.js` — maze generation and placement
- `game/src/game.js` — state, rules, timer, wisps, fog of war
- `game/src/render.js` — all drawing: maze, glow, HUD, minimap, screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized sound effects
- `game/src/shots.js` — deterministic screenshot states (`?shot=start|play|exit|win`)
- `game/src/main.js` — bootstrap and menu shortcuts
- `main.ts` — the make.fun hand-in program (copies `game/` + `screenshots/`, writes `dossier.json`)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
