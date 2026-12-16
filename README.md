# THE CLOCKWORK GREENHOUSE: twin glasshouses grow apart overnight — blooms open, bees drift, watering cans wander between the gardener's two rounds. 30 glasshouses, 450 differences, 10 kinds of change, 3 hints a house

[![make.fun · best-spot-the-difference-game-20261216-0400](https://make.fun/badge/best-spot-the-difference-game-20261216-0400.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)
[![rank](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/Kikuk00/makefun-best-spot-the-difference-game-20261216-0400/rank.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)
[![reward](https://make.fun/badge/best-spot-the-difference-game-20261216-0400/Kikuk00/makefun-best-spot-the-difference-game-20261216-0400/reward.svg)](https://make.fun/bounty/best-spot-the-difference-game-20261216-0400)

Bounty: https://make.fun/bounty/best-spot-the-difference-game-20261216-0400

A spot-the-difference game. The gardener walks each glasshouse twice; between
the first round and the second, the clockwork night rearranges exactly
15 things. Click a difference in either picture to ring it on both.

## The numbers (all generated and verified by test)

- **30 glasshouses**, each with its own name, season and glass-and-sky palette
- **15 differences per house — 450 in all**, seeded deterministically so every
  house is identical on every visit
- **10 kinds of change**, all ten in every house: colour swap, missing object,
  added object, moved object, size change, flipped/turned object, flower-head
  count change, repainted label, clock jump, blooms opening or closing
- **3 hints per house**, each ringing one remaining difference in amber

## How to play

- Click a difference in **either** picture; a green ring marks it on both.
- The big counter always shows how many are **still to find**.
- Finds in quick succession build a **combo multiplier** (up to ×5).
- A wrong click costs **50 points and 5 seconds**, with a shake and a red X.
- Clear all 15 to earn stars and unlock the next glasshouse on the map;
  progress persists in `localStorage`.
- Keyboard: arrow keys move the blue ring, Tab switches picture, Enter marks,
  H hint, P pause, R restart, N next house, M map, ? help.
- Sound is synthesised with WebAudio oscillators (mute toggle in the HUD);
  there are no audio files, no images, no fonts and no network requests.

## Run it

The game is the static site in `game/` — serve it with any static server:

```sh
python3 -m http.server -d game 8080
# then open http://localhost:8080
```

Screenshot states used for the dossier live behind URL queries:
`?shot=cover`, `?shot=house`, `?shot=hint`, `?shot=map` (see `shots.json`).

The entry program copies `game/` and `screenshots/` to the output directory
and writes `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — page, HUD, overlays, styling
- `game/src/world.js` — seeded glasshouse generator (30 houses × 15 differences)
- `game/src/render.js` — canvas painting of both panels and all markers
- `game/src/main.js` — game flow: marking, combo, hints, map, pause, sound
- `main.ts` — entry program; `vendor/makefun-game.ts` — make.fun dossier library

MIT licensed; see `LICENSE`.
