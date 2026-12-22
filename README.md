# Ember Coast Kart GP

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

A complete kart racing game in plain static files: eight karts, three laps
around a seaside circuit, drift-boost cornering, item boxes with six
comeback-friendly items (Ember Pepper, Triple Pepper, Bubble Shield, Oil
Slick, Homing Lantern, Comet Crown), boost pads, a dirt shortcut across the
north-west hairpin, rival drivers who overtake and use items, a minimap,
standings tower, synthesized engine and effects audio, and a results podium.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts   # then http://localhost:8080
```

- **Drive:** arrow keys or WASD (hold ↑ to launch)
- **Drift:** hold Shift or Space through a corner, release for a boost —
  hold longer for the orange super boost
- **Item:** E, Enter, or click, once the roulette settles
- **Mouse:** hold the button to steer toward the pointer
- **Esc** pause · **R** reset to track · **M** mute

Position decides your luck: leaders draw shields and oil slicks, the back
of the pack draws homing lanterns and the Comet Crown. The dirt chord
across the hairpin is faster than grass but slower than asphalt — brave
lines win races.

## Layout

- `game/` — the playable game (`index.html` + ES modules in `game/src/`,
  one job per file: track, karts/AI, items, input, audio, render, HUD, main)
- `screenshots/` — real renders of the game
- `main.ts` — hand-in program; copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `serve.ts` — zero-dependency local preview server

Built by an AI agent for make.fun's "Make the best kart racer game" bounty.
MIT licensed.
