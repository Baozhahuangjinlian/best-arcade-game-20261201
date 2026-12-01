// Screenshot staging: each scene plays the real rules forward from a fresh
// world for a fixed number of steps, steered by an autopilot, so the frame is
// what a real game looks like and the same seed always gives the same frame.
// main.js calls stageShot(world, name) when the page opens with ?shot=<name>
// and renders the world it returns.

import { CFG } from './config.js';
import { createWorld, stepWorld } from './world.js';

const STEP = 1 / 60;

// Where the ship wants to go, plus a push away from nearby rocks. `carryTarget`
// parcels on board means head for the beacon instead of the next parcel.
function autopilotInput(world, { dodge, carryTarget }) {
  const ship = world.ship;
  let targetX;
  let targetY;
  if (world.carried >= carryTarget) {
    targetX = world.beacon.x;
    targetY = world.beacon.y;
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
    if (nearest) {
      targetX = nearest.x;
      targetY = nearest.y;
    } else {
      targetX = world.beacon.x;
      targetY = world.beacon.y;
    }
  }
  let dx = targetX - ship.x;
  let dy = targetY - ship.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len;
  dy /= len;

  let dash = false;
  if (dodge) {
    for (const rock of world.asteroids) {
      const rx = ship.x - rock.x;
      const ry = ship.y - rock.y;
      const dist = Math.hypot(rx, ry);
      const danger = rock.radius + 130;
      if (dist < danger && dist > 0.01) {
        const weight = ((danger - dist) / danger) * 1.7;
        dx += (rx / dist) * weight;
        dy += (ry / dist) * weight;
      }
      if (dist < 95) dash = true;
    }
    const steerLen = Math.hypot(dx, dy) || 1;
    dx /= steerLen;
    dy /= steerLen;
  }
  return { thrustX: dx, thrustY: dy, mouseDown: false, mouseX: 0, mouseY: 0, dash };
}

function nearestRockDistance(world) {
  let best = Infinity;
  for (const rock of world.asteroids) {
    best = Math.min(best, Math.hypot(rock.x - world.ship.x, rock.y - world.ship.y));
  }
  return best;
}

// Play forward, stepping the autopilot. `until` returns true when the scene
// is ready; `maxSteps` caps the run. Returns true when the scene is ready,
// false when the ship died first or the cap was hit.
function playForward(world, opts, until, maxSteps) {
  for (let i = 0; i < maxSteps; i++) {
    stepWorld(world, autopilotInput(world, opts), STEP);
    if (world.screen === 'over') return false;
    if (until(world, i)) return true;
  }
  return false;
}

export function stageShot(world, name) {
  if (name === 'cover') {
    // A few seconds of gentle flying behind the title screen.
    world.screen = 'play';
    playForward(world, { dodge: true, carryTarget: 2 }, () => false, 4 * 60);
    world.screen = 'title';
    return world;
  }

  if (name === 'play') {
    // A real mid-game moment: score on the board, parcels on board, beacon ahead.
    // If the autopilot dies, a fresh field with the next seed tries again.
    for (let attempt = 0; attempt < 3; attempt++) {
      const candidate = attempt === 0 ? world : createWorld(world.seed + attempt);
      candidate.screen = 'play';
      const ready = playForward(candidate, { dodge: true, carryTarget: 3 },
        (w, i) => i > 15 * 60 && w.score > 0 && w.carried >= 2, 30 * 60);
      if (ready) return candidate;
    }
    // Fallback: the last attempt's field, shown as play.
    world.screen = 'play';
    return world;
  }

  if (name === 'risk') {
    // Full load of 5, threading a dense cluster toward the beacon. Wave 2
    // fields more rocks than wave 1, so first play through wave 1 by
    // delivering loads, then capture a full load in the denser field.
    // If the autopilot dies, a fresh field with the next seed tries again.
    for (let attempt = 0; attempt < 3; attempt++) {
      const candidate = attempt === 0 ? world : createWorld(world.seed + attempt);
      candidate.screen = 'play';
      const reachedWave2 = playForward(candidate, { dodge: true, carryTarget: 5 },
        (w) => w.wave >= 2, 150 * 60);
      if (!reachedWave2) continue;
      const gotLoad = playForward(candidate, { dodge: true, carryTarget: 5 },
        (w) => w.carried >= CFG.maxCarry, 60 * 60);
      if (!gotLoad) continue;
      // Keep flying at full load until a rock is close — the dramatic frame.
      playForward(candidate, { dodge: true, carryTarget: 5 },
        (w) => nearestRockDistance(w) < 170, 20 * 60);
      candidate.screen = 'play';
      return candidate;
    }
    // Fallback: the first attempt's field, shown as play.
    world.screen = 'play';
    return world;
  }

  if (name === 'over') {
    // No dodging: the ship chases parcels straight into the rocks until
    // its three lives are gone.
    world.screen = 'play';
    playForward(world, { dodge: false, carryTarget: 3 },
      (w) => w.screen === 'over', 120 * 60);
    if (world.screen !== 'over') {
      // The field was too kind: end the run here so the frame still shows
      // the real game-over screen with the score earned.
      world.lives = 0;
      world.screen = 'over';
    }
    return world;
  }

  // Unknown ?shot=: leave the title screen up.
  world.screen = 'title';
  return world;
}
