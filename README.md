[![Competition](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![Rank](https://make.fun/badge/best-arcade-game-20261201-2000/midorima66/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![Reward](https://make.fun/badge/best-arcade-game-20261201-2000/midorima66/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

# EMBERSTORM

Entry for the make.fun bounty [Best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000).

An original arcade arena survival game. Pilot the last ember-ship, blast the
shard swarm, and grab the embers they drop — embers collected close to a live
shard pay double. Survive wave after wave; three ships, no mercy.

## How to play

Serve `game/` with any static HTTP server and open `game/index.html` in a
desktop browser. No network requests, no build step.

- **WASD / Arrow keys** — fly
- **Auto-fire** — always on, aims at the nearest shard
- **Space** — dash through shards (briefly invulnerable, shatters what it touches)
- **Click** — nova blast, shatters nearby shards (limited charges, +1 per wave cleared)
- **P** — pause · **M** — mute

## The rules, in one line

One rule to learn in ten seconds — *danger pays double* — and a hundred waves
to master: kills and embers build a combo multiplier (up to x5) that only
keeps ticking while you keep scoring, waves escalate in readable patterns
(lines, rings, streams), and five shard kinds unlock one by one — Drifters,
Chasers, Spinners, Splitters, and Spitters that shoot back.

## Layout

- `game/index.html` — the page; `game/src/main.js` — the loop and screens
- `game/src/config.js` — tuning and palette · `game/src/random.js` — seeded RNG
- `game/src/input.js` — keyboard and mouse · `game/src/audio.js` — synth sound
- `game/src/entities.js` — ship, shards, bullets, embers, particles
- `game/src/waves.js` — the wave director · `game/src/scoring.js` — score & combo
- `game/src/render.js` — all drawing and the HUD · `game/src/shots.js` — staged scenes
- `game/src/world.js` — the run state and the fixed-step update
- `main.ts` — hands `game/` and `screenshots/` in as the entry
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
