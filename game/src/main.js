// Comet Courier — boot, the fixed-step loop and the screen state machine.
// ?seed=N picks the field; ?shot=cover|play|risk|over stages one screenshot
// scene instead of starting the game, then sets window.__shotReady.

import { CFG } from './config.js';
import { createWorld, resetWorld, stepWorld } from './world.js';
import { drawWorld } from './render.js';
import {
  attachInput,
  consumeFrameFlags,
  createInput,
  thrustDirection,
  wasPressed,
} from './input.js';
import {
  createAudio,
  ensureAudio,
  playDash,
  playDelivery,
  playGameOver,
  playHit,
  playNearMiss,
  playPickup,
  playWaveClear,
  toggleMute,
} from './audio.js';
import { stageShot } from './shots.js';

const STEP = 1 / 60;
const BEST_KEY = 'comet-courier-best';

function readBest() {
  try {
    const stored = window.localStorage.getItem(BEST_KEY);
    const value = stored === null ? 0 : Number.parseInt(stored, 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

function saveBest(score) {
  try {
    window.localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Private mode or no storage: the best score just lives for this session.
  }
}

function playEventSounds(audio, events, carriedBefore) {
  for (const event of events) {
    if (event === 'pickup') playPickup(audio);
    else if (event === 'delivery') playDelivery(audio, carriedBefore);
    else if (event === 'dash') playDash(audio);
    else if (event === 'nearmiss') playNearMiss(audio);
    else if (event === 'hit') playHit(audio);
    else if (event === 'waveclear') playWaveClear(audio);
    else if (event === 'gameover') playGameOver(audio);
  }
}

function main() {
  const params = new URLSearchParams(window.location.search);
  const seed = Number.parseInt(params.get('seed') ?? '1', 10) || 1;
  const shot = params.get('shot');

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const statusLine = document.getElementById('status');

  let world = createWorld(seed);
  world.best = readBest();
  const input = createInput();
  const audio = createAudio();
  attachInput(input, canvas);

  // Test hook for headless play-testing: window.__comet.world is the live world.
  Object.defineProperty(window, '__comet', {
    value: { get world() { return world; } },
  });

  function describeStatus() {
    if (!statusLine) return;
    if (world.screen === 'title') {
      statusLine.textContent = 'Comet Courier. Press Space to start. Collect parcels and deliver them to the beacon.';
    } else if (world.screen === 'play') {
      statusLine.textContent = `Score ${world.score}. Lives ${world.lives}. Wave ${world.wave}. Carrying ${world.carried} parcels.`;
    } else if (world.screen === 'pause') {
      statusLine.textContent = `Paused. Score ${world.score}. Press P to resume.`;
    } else {
      statusLine.textContent = `Game over. Final score ${world.score}. Best ${Math.max(world.best, world.score)}. Press Space to retry.`;
    }
  }

  // --- Screenshot mode: stage, paint twice, signal readiness, stop. ---
  if (shot) {
    world = stageShot(world, shot);
    world.best = Math.max(world.best, readBest());
    drawWorld(ctx, world);
    drawWorld(ctx, world);
    describeStatus();
    window.__shotReady = true;
    return;
  }

  // --- Live game ---
  let lastTime = performance.now();
  let accumulator = 0;

  function frame(now) {
    const elapsed = Math.min(0.25, (now - lastTime) / 1000);
    lastTime = now;
    accumulator += elapsed;

    // One-shot keys, read once per animation frame.
    const startPressed = wasPressed(input, ' ', 'Enter') || input.mouseClicked;
    const dashPressed = wasPressed(input, ' ') || input.mouseClicked;
    const pausePressed = wasPressed(input, 'p', 'P', 'Escape');
    const mutePressed = wasPressed(input, 'm', 'M');

    if (mutePressed) {
      ensureAudio(audio);
      toggleMute(audio);
    }
    if (startPressed) ensureAudio(audio);

    if (pausePressed && (world.screen === 'play' || world.screen === 'pause')) {
      world.screen = world.screen === 'play' ? 'pause' : 'play';
    }

    if (world.screen === 'title' && startPressed) {
      world = createWorld(seed);
      world.best = readBest();
      world.screen = 'play';
      input.pressed.clear(); // Space started the game; it must not also dash.
    } else if (world.screen === 'over' && startPressed) {
      world = resetWorld(world);
      saveBest(world.best);
      input.pressed.clear();
    }

    while (accumulator >= STEP) {
      accumulator -= STEP;
      if (world.screen === 'play') {
        const dir = thrustDirection(input);
        const carriedBefore = world.carried;
        const events = stepWorld(world, {
          thrustX: dir.x,
          thrustY: dir.y,
          mouseDown: input.mouseDown,
          mouseX: input.mouseX,
          mouseY: input.mouseY,
          dash: dashPressed,
        }, STEP);
        playEventSounds(audio, events, carriedBefore);
        if (world.score > world.best) {
          world.best = world.score;
          saveBest(world.best);
        }
      } else if (world.screen === 'title') {
        // Attract mode: the field lives behind the title. A fresh field
        // whenever the autopilot loses a life, so the title never shows
        // a game over.
        const dir = attractDirection(world);
        stepWorld(world, dir, STEP);
        if (world.lives < CFG.startLives || world.screen !== 'title') {
          world = createWorld(seed);
          world.best = readBest();
        }
      } else {
        // Pause / game over: the field freezes, time still passes for blinks.
        world.time += STEP;
      }
    }

    consumeFrameFlags(input);
    drawWorld(ctx, world);
    describeStatus();
    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}

// Gentle autopilot for the title screen's live field: chase parcels, dodge
// rocks, head for the beacon with a load. Written here, not in shots.js,
// because it steers the live title screen rather than staging a screenshot.
function attractDirection(world) {
  const ship = world.ship;
  let tx;
  let ty;
  if (world.carried >= 2) {
    tx = world.beacon.x;
    ty = world.beacon.y;
  } else {
    let nearest = null;
    let nearestDist = Infinity;
    for (const parcel of world.parcels) {
      const d = Math.hypot(parcel.x - ship.x, parcel.y - ship.y);
      if (d < nearestDist) {
        nearestDist = d;
        nearest = parcel;
      }
    }
    tx = nearest ? nearest.x : world.beacon.x;
    ty = nearest ? nearest.y : world.beacon.y;
  }
  let dx = tx - ship.x;
  let dy = ty - ship.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;
  for (const rock of world.asteroids) {
    const rx = ship.x - rock.x;
    const ry = ship.y - rock.y;
    const dist = Math.hypot(rx, ry);
    const danger = rock.radius + 120;
    if (dist < danger && dist > 0.01) {
      const weight = ((danger - dist) / danger) * 1.6;
      dx += (rx / dist) * weight;
      dy += (ry / dist) * weight;
    }
  }
  const steerLen = Math.hypot(dx, dy) || 1;
  return {
    thrustX: dx / steerLen,
    thrustY: dy / steerLen,
    mouseDown: false,
    mouseX: 0,
    mouseY: 0,
    dash: false,
  };
}

main();
