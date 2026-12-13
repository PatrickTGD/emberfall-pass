# Emberfall Pass

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/PatrickTGD/emberfall-pass/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/PatrickTGD/emberfall-pass/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A lantern-lit turn-based tactics game, built for the
[make.fun "Make the best turn-based tactics game" competition](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).

Five lantern knights hold a mountain pass against the Hollow Horde across
three missions: rout the Horde at dusk, keep the Dawn Bell standing at the
river ford, then face the Hollow King on his ashen throne. Everyone acts in
**speed order** — watch the turn strip — so fast Pell and the wraiths strike
before slow brutes. Move on blue tiles, strike foes in the red corners, and
read the exact **damage preview** (damage, hit %, crit, counterattack)
before you commit. Pine cover, high rocks, lantern shrines, rivers and
bridges all change the maths. Each hero has a signature ★ ability on a
3-round cooldown: Aegis Wall, Rain of Arrows, Ember Nova, Dawn Blessing,
Piercing Charge. Spitters poison, brutes splash and hunt the bell, wraiths
drain, and the King unleashes a Hollow Nova at half health.

## How to play

- **Click a blue tile** — move (then attack, use ★ ability, or Wait)
- **Click a foe** — attack (hover first for the damage preview); click a far
  foe and your hero walks into range and strikes
- **A** — ability, then click the orange target tiles · **U** — undo move
- **Space** — wait / end turn · **Tab** — cycle foes
- **Arrows + Enter** — full keyboard play · **H** — help · **M** — mute ·
  **R** — restart mission
- Mother Sable the cleric heals by clicking a wounded ally.

## Run it

Static files, no build step, no network, no external assets — all art is
drawn in canvas code and all sound is synthesized. Serve the `game/` folder
with any static server, or use the included one:

```sh
node serve.ts        # then open http://127.0.0.1:8080
```

`main.ts` is the make.fun hand-in program: it copies `game/` and
`screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes
`dossier.json` via `vendor/makefun-game.ts`.

## Layout

- `game/js/data-missions.js` — hero/enemy classes, terrain rules, 3 missions
- `game/js/battle-engine.js` — initiative, movement ranges, combat, abilities, enemy AI
- `game/js/render-scene.js` — board, terrain, hand-drawn unit figures
- `game/js/render-panels.js` — turn order, unit card, damage preview, log, overlays
- `game/js/input-and-main.js` — mouse/keyboard, turn flow, animation loop
- `game/js/screenshot-staging.js` — `?shot=` states used for the screenshots
- `game/js/sound-bleeps.js` — synthesized WebAudio sound effects

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
