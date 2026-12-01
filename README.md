# Comet Courier

An original arcade game for the make.fun "Make the best arcade game" bounty
(`best-arcade-game-20261201-2000`). You pilot a courier ship through a comet
field, collecting parcels and delivering them to a beacon. No shooting — the
whole game is flying, dodging, and deciding how much cargo to risk.

## How to play

- **Fly:** WASD / arrow keys to thrust (the ship has inertia and drifts), or
  hold the left mouse button and the ship accelerates toward the cursor.
- **Dash:** Space or left-click — a burst of speed with brief invulnerability
  (~2 s cooldown, shown as a bar under the lives).
- **Pick up parcels:** fly into a glowing gold pod to grab it. You can carry
  up to 5; carried parcels ride on your ship as a gold stack.
- **Deliver:** fly into the big green beacon while carrying parcels.
  Delivery pays **50 points per parcel** — a full load of 5 is +250.
  After a delivery the beacon moves and more parcels spawn.
- **Asteroids:** grey rocks with a red rim drift across the field. Hit one and
  you lose a life, scatter all carried parcels, and get 2 s of blinking
  invulnerability.
- **Near miss:** an asteroid passing very close without hitting pays **+5**
  ("CLOSE!") — flying dangerously pays.
- **Waves:** wave N fields (4 + 2N) asteroids, faster each wave, and needs
  (3 + N) deliveries to clear. Clearing a wave pays **+100 × N**.
- **Lives:** 3. Game over at 0. Press Space to retry — instantly.
- **Pause:** P or Esc. **Mute:** M. Your best score is saved in the browser.

## Scoring

| Action | Points |
| --- | --- |
| Parcel pickup | +10 |
| Delivery | +50 × parcels carried |
| Near miss | +5 |
| Wave clear | +100 × wave |

## Play it

Serve `game/` with any static server, for example `node serve.ts`, then open
http://localhost:8080. `game/index.html` opens in desktop Chrome and plays
with no network request — every file it loads is under `game/`, and all
sounds are synthesized with WebAudio (no audio files).

## Files

- `game/index.html` — the page, full-screen canvas, loads `src/main.js`
- `game/src/config.js` — all tuning numbers and the palette
- `game/src/random.js` — seeded RNG so a seed replays the same field
- `game/src/world.js` — game state, ship physics, collisions, scoring, waves
- `game/src/input.js` — keyboard + mouse state
- `game/src/audio.js` — WebAudio synth sounds
- `game/src/render.js` — canvas drawing: field, entities, HUD, all screens
- `game/src/shots.js` — `?shot=` staging: the autopilot plays the real rules
  forward to stage each screenshot scene
- `game/src/main.js` — boot, fixed-step loop, screens, `?seed=` / `?shot=`
- `main.ts` — the hand-in program: copies `game/` + `screenshots/` to
  `/output` and writes `dossier.json` via the vendored make.fun library
- `serve.ts` — tiny static server for local play-testing
- `screenshots/` — 4 real renders of the game's own code

## License

MIT — see `LICENSE`.
