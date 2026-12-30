# FROSTLINE: Northern Curling

*Every Stone Changes Everything.*

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/31920/frostline-northern-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/31920/frostline-northern-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

Built for [make.fun](https://make.fun) — bounty: [Make the best curling game](https://make.fun/bounty/best-curling-game-20261228-2125).


A complete, original curling game set in an aurora-lit Arctic arena, built
for make.fun's "Make the best curling game" bounty. EMBER, the flame foxes,
face TIDAL, the ice whales, over 4 ends of 6 stones — with hammer, blank
ends, extra ends, sweeping, curl, tactical prediction, shot replays and six
challenge layouts. All art and sound are procedural: no assets, no network
requests, fully offline.

## Play

Open `game/index.html` in a desktop browser, or serve it:

```sh
node serve.ts        # http://localhost:8080
```

- **Aim** with the mouse; the dashed line predicts the curling path, first
  contact and resting spot.
- **Hold left click** to charge power (the TEE marker is draw weight),
  release to throw, right-click to cancel.
- **A / D** set curl direction, **S** straightens, the **wheel** trims curl.
- **Hold SPACE** while a stone slides to sweep: two brushes polish the ice,
  the stone travels farther and curls less. Stamina is limited per stone.
- **Hold SHIFT** for the tactical view; **R** replays a big shot in slow
  motion; **ESC** pauses.

Modes: versus AI (Rookie / Pro / Master — Master searches candidate
deliveries in the physics simulator), local two-player, and six Aurora
Challenges with star ratings. English and Chinese interfaces.

## Layout

```
main.ts                  make.fun hand-in: copies game/ + screenshots/, writes dossier.json
serve.ts                 tiny static server for local play
vendor/makefun-game.ts   official kit library, unchanged
game/
  index.html             entry page (classic scripts, works from file://)
  style.css
  src/config.js          stage, sheet geometry, physics tuning, teams
  src/physics.js         friction, curl, collisions, scoring, simulation
  src/ai.js              three difficulties, five tactics, shot search
  src/audio.js           Web Audio synthesis: ice, brushes, impacts, pad
  src/arena.js           aurora stadium, ice surface, house, team crests
  src/stones.js          granite stones, sweeping brushes, particles
  src/ui.js              broadcast scoreboard, delivery console, menus
  src/game.js            match flow, challenges, replays, screenshot scenes
screenshots/             four 1920x1080 renders of the running game
tests/run-tests.js       physics / scoring / AI self-tests
```

## Verify

```sh
node tests/run-tests.js                              # 19 checks
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
```

Screenshot scenes are reproducible from the game itself:
`game/index.html?shot=1` … `?shot=4` freeze the four composed match states.

## License

MIT — see `LICENSE`.
