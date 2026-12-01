// Comet Courier — the game itself: ship physics, asteroids, parcels, the
// beacon, collisions, scoring and waves. Pure state + step function; it knows
// nothing about the DOM or the canvas, so the shot staging can drive it with
// synthetic input and a fixed step.

import { CFG } from './config.js';
import { angle, fieldPoint, intRange, mulberry32, range } from './random.js';

let nextId = 1;

function makeStars(rng, count) {
  const stars = [];
  for (let i = 0; i < count; i++) {
    stars.push({
      x: rng() * CFG.viewWidth,
      y: rng() * CFG.viewHeight,
      size: range(rng, 0.6, 2.2),
      twinkle: range(rng, 0.4, 2.4),
      phase: rng() * Math.PI * 2,
    });
  }
  return stars;
}

function makeShip() {
  return {
    x: CFG.viewWidth / 2,
    y: CFG.viewHeight * 0.62,
    vx: 0,
    vy: 0,
    facing: -Math.PI / 2,
    invulnerable: 0,
    dashTimer: 0,
    dashCooldown: 0,
    trail: [], // recent positions, drawn as the engine trail
  };
}

function makeAsteroid(rng, wave, anywhere) {
  const radius = range(rng, CFG.asteroidMinRadius, CFG.asteroidMaxRadius);
  const speed = (CFG.asteroidBaseSpeed + CFG.asteroidSpeedPerWave * wave)
    * range(rng, 0.7, 1.3) * (44 / radius);
  const dir = angle(rng);
  const point = anywhere
    ? fieldPoint(rng, CFG.viewWidth, CFG.viewHeight, 60)
    : edgePoint(rng);
  // Irregular rock: a fixed set of radial bumps around the circle.
  const bumps = [];
  const bumpCount = intRange(rng, 7, 10);
  for (let i = 0; i < bumpCount; i++) bumps.push(range(rng, 0.78, 1.16));
  return {
    id: nextId++,
    x: point.x,
    y: point.y,
    vx: Math.cos(dir) * speed,
    vy: Math.sin(dir) * speed,
    radius,
    rotation: angle(rng),
    spin: range(rng, -CFG.asteroidSpin, CFG.asteroidSpin) * (30 / radius),
    bumps,
    nearMissGiven: false,
  };
}

// A point just outside one edge of the field, so rocks drift in from off-screen.
function edgePoint(rng) {
  const side = Math.floor(rng() * 4);
  const margin = 50;
  if (side === 0) return { x: -margin, y: rng() * CFG.viewHeight };
  if (side === 1) return { x: CFG.viewWidth + margin, y: rng() * CFG.viewHeight };
  if (side === 2) return { x: rng() * CFG.viewWidth, y: -margin };
  return { x: rng() * CFG.viewWidth, y: CFG.viewHeight + margin };
}

function makeParcel(rng) {
  const dir = angle(rng);
  const point = fieldPoint(rng, CFG.viewWidth, CFG.viewHeight, 70);
  return {
    id: nextId++,
    x: point.x,
    y: point.y,
    vx: Math.cos(dir) * CFG.parcelDrift,
    vy: Math.sin(dir) * CFG.parcelDrift,
    phase: rng() * Math.PI * 2,
  };
}

function makeBeacon(rng, ship) {
  // Somewhere new, far enough from the ship to be a real trip.
  for (let tries = 0; tries < 24; tries++) {
    const point = fieldPoint(rng, CFG.viewWidth, CFG.viewHeight, 110);
    if (Math.hypot(point.x - ship.x, point.y - ship.y) >= CFG.beaconMinGap) {
      return { x: point.x, y: point.y, pulse: 0 };
    }
  }
  return { x: CFG.viewWidth * 0.85, y: CFG.viewHeight * 0.2, pulse: 0 };
}

export function createWorld(seed = 1) {
  const rng = mulberry32(seed);
  const world = {
    seed,
    rng,
    screen: 'title', // title | play | pause | over
    time: 0,
    score: 0,
    best: 0,
    lives: CFG.startLives,
    wave: 1,
    carried: 0,
    deliveredThisWave: 0,
    deliveriesToClear: CFG.deliveriesBase + 1,
    shake: 0,
    banner: null, // { text, sub, timer }
    floaters: [], // { x, y, text, colour, timer }
    particles: [], // { x, y, vx, vy, life, maxLife, size, colour }
    ship: makeShip(),
    asteroids: [],
    parcels: [],
    beacon: null,
    stars: makeStars(rng, 130),
    nearMissFlash: 0, // timer for the "CLOSE!" spark drawn at the ship
  };
  world.beacon = makeBeacon(rng, world.ship);
  spawnWaveAsteroids(world);
  for (let i = 0; i < CFG.parcelsOnField; i++) world.parcels.push(makeParcel(rng));
  return world;
}

function spawnWaveAsteroids(world) {
  const count = CFG.asteroidsBase + CFG.asteroidsPerWave * world.wave;
  while (world.asteroids.length < count) {
    const rock = makeAsteroid(world.rng, world.wave, false);
    // Keep the opening field clear around the ship so wave 1 never spawns a
    // rock on top of the player.
    if (Math.hypot(rock.x - world.ship.x, rock.y - world.ship.y) < 220) continue;
    world.asteroids.push(rock);
  }
}

function wrap(entity, margin) {
  if (entity.x < -margin) entity.x += CFG.viewWidth + margin * 2;
  if (entity.x > CFG.viewWidth + margin) entity.x -= CFG.viewWidth + margin * 2;
  if (entity.y < -margin) entity.y += CFG.viewHeight + margin * 2;
  if (entity.y > CFG.viewHeight + margin) entity.y -= CFG.viewHeight + margin * 2;
}

function burst(world, x, y, colour, count, speed) {
  for (let i = 0; i < count; i++) {
    const dir = world.rng() * Math.PI * 2;
    const v = speed * (0.3 + world.rng() * 0.7);
    world.particles.push({
      x, y,
      vx: Math.cos(dir) * v,
      vy: Math.sin(dir) * v,
      life: 0,
      maxLife: 0.5 + world.rng() * 0.4,
      size: 2 + world.rng() * 3.5,
      colour,
    });
  }
}

function floater(world, x, y, text, colour) {
  world.floaters.push({ x, y, text, colour, timer: 1.1 });
}

function showBanner(world, text, sub) {
  world.banner = { text, sub, timer: 2.2 };
}

function scatterParcels(world) {
  // A hit throws every carried parcel back into the field near the ship.
  while (world.carried > 0) {
    world.carried--;
    const parcel = makeParcel(world.rng);
    const dir = world.rng() * Math.PI * 2;
    parcel.x = world.ship.x + Math.cos(dir) * 60;
    parcel.y = world.ship.y + Math.sin(dir) * 60;
    world.parcels.push(parcel);
  }
}

function loseLife(world, events) {
  world.lives -= 1;
  world.shake = CFG.shakeOnHit;
  scatterParcels(world);
  world.ship.invulnerable = CFG.hitInvulnerable;
  world.ship.vx = 0;
  world.ship.vy = 0;
  burst(world, world.ship.x, world.ship.y, CFG.colours.danger, 26, 260);
  events.push('hit');
  if (world.lives <= 0) {
    world.screen = 'over';
    events.push('gameover');
  }
}

function clearWave(world, events) {
  world.score += CFG.pointsWaveClearPerWave * world.wave;
  showBanner(world, `WAVE ${world.wave} CLEAR`, `+${CFG.pointsWaveClearPerWave * world.wave} bonus`);
  events.push('waveclear');
  world.wave += 1;
  world.deliveredThisWave = 0;
  world.deliveriesToClear = CFG.deliveriesBase + world.wave;
  spawnWaveAsteroids(world);
}

// One fixed step of play. `input` is { thrustX, thrustY, mouseDown, mouseX,
// mouseY, dash } — main.js builds it from the real input; shots.js builds it
// from the autopilot. `events` collects sound cues: 'pickup', 'delivery',
// 'dash', 'nearmiss', 'hit', 'waveclear', 'gameover'.
export function stepWorld(world, input, dt) {
  const ship = world.ship;
  world.time += dt;
  world.beacon.pulse += dt;
  if (world.shake > 0) world.shake = Math.max(0, world.shake - CFG.shakeDecay * dt);
  if (world.nearMissFlash > 0) world.nearMissFlash -= dt;
  if (world.banner) {
    world.banner.timer -= dt;
    if (world.banner.timer <= 0) world.banner = null;
  }
  for (const f of world.floaters) f.timer -= dt;
  world.floaters = world.floaters.filter((f) => f.timer > 0);
  for (const p of world.particles) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
  }
  world.particles = world.particles.filter((p) => p.life < p.maxLife);

  const events = [];

  // --- Ship steering ---
  let ax = input.thrustX * CFG.thrust;
  let ay = input.thrustY * CFG.thrust;
  if (input.mouseDown) {
    const dx = input.mouseX - ship.x;
    const dy = input.mouseY - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 24) {
      ax += (dx / dist) * CFG.thrust;
      ay += (dy / dist) * CFG.thrust;
    }
  }
  if (input.dash && ship.dashCooldown <= 0 && ship.dashTimer <= 0) {
    // Dash toward the current thrust, or the way the ship faces when idle.
    let dx = input.thrustX;
    let dy = input.thrustY;
    if (dx === 0 && dy === 0 && input.mouseDown) {
      dx = input.mouseX - ship.x;
      dy = input.mouseY - ship.y;
    }
    if (dx === 0 && dy === 0) {
      dx = Math.cos(ship.facing);
      dy = Math.sin(ship.facing);
    }
    const len = Math.hypot(dx, dy);
    ship.vx = (dx / len) * CFG.dashSpeed;
    ship.vy = (dy / len) * CFG.dashSpeed;
    ship.dashTimer = CFG.dashTime;
    ship.dashCooldown = CFG.dashCooldown;
    ship.invulnerable = Math.max(ship.invulnerable, CFG.dashInvulnerable);
    events.push('dash');
  }
  ship.vx += ax * dt;
  ship.vy += ay * dt;
  const dragFactor = Math.pow(CFG.drag, dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > CFG.maxSpeed && ship.dashTimer <= 0) {
    ship.vx = (ship.vx / speed) * CFG.maxSpeed;
    ship.vy = (ship.vy / speed) * CFG.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  wrap(ship, 20);
  if (speed > 40) ship.facing = Math.atan2(ship.vy, ship.vx);
  if (ship.dashCooldown > 0) ship.dashCooldown -= dt;
  if (ship.dashTimer > 0) ship.dashTimer -= dt;
  if (ship.invulnerable > 0) ship.invulnerable -= dt;
  ship.trail.push({ x: ship.x, y: ship.y });
  if (ship.trail.length > 14) ship.trail.shift();

  // --- Asteroids drift and tumble ---
  for (const rock of world.asteroids) {
    rock.x += rock.vx * dt;
    rock.y += rock.vy * dt;
    rock.rotation += rock.spin * dt;
    wrap(rock, 60);
  }

  // --- Parcels drift ---
  for (const parcel of world.parcels) {
    parcel.x += parcel.vx * dt;
    parcel.y += parcel.vy * dt;
    parcel.phase += dt * 3;
    wrap(parcel, 20);
  }

  // --- Pickups ---
  for (let i = world.parcels.length - 1; i >= 0; i--) {
    const parcel = world.parcels[i];
    if (Math.hypot(parcel.x - ship.x, parcel.y - ship.y) < CFG.parcelRadius + CFG.shipRadius) {
      if (world.carried < CFG.maxCarry) {
        world.parcels.splice(i, 1);
        world.carried += 1;
        world.score += CFG.pointsPickup;
        burst(world, parcel.x, parcel.y, CFG.colours.parcel, 10, 140);
        floater(world, parcel.x, parcel.y - 18, `+${CFG.pointsPickup}`, CFG.colours.parcel);
        events.push('pickup');
        // Keep the field stocked.
        world.parcels.push(makeParcel(world.rng));
      }
    }
  }

  // --- Delivery at the beacon ---
  if (world.carried > 0
    && Math.hypot(world.beacon.x - ship.x, world.beacon.y - ship.y) < CFG.beaconRadius + CFG.shipRadius) {
    const bonus = CFG.pointsPerParcelDelivered * world.carried;
    world.score += bonus;
    floater(world, world.beacon.x, world.beacon.y - CFG.beaconRadius - 10,
      `+${bonus} DELIVERED`, CFG.colours.beacon);
    burst(world, world.beacon.x, world.beacon.y, CFG.colours.beacon, 22, 220);
    events.push('delivery');
    world.deliveredThisWave += 1;
    world.carried = 0;
    world.beacon = makeBeacon(world.rng, ship);
    if (world.deliveredThisWave >= world.deliveriesToClear) clearWave(world, events);
  }

  // --- Asteroid collisions and near misses ---
  if (ship.invulnerable <= 0) {
    for (const rock of world.asteroids) {
      const dist = Math.hypot(rock.x - ship.x, rock.y - ship.y);
      if (dist < rock.radius + CFG.shipRadius - 3) {
        loseLife(world, events);
        break;
      }
    }
  }
  for (const rock of world.asteroids) {
    const dist = Math.hypot(rock.x - ship.x, rock.y - ship.y);
    const touch = rock.radius + CFG.shipRadius;
    if (dist < touch + CFG.nearMissGap && dist >= touch - 3) {
      if (!rock.nearMissGiven) {
        rock.nearMissGiven = true;
        world.score += CFG.pointsNearMiss;
        world.nearMissFlash = 0.35;
        floater(world, ship.x, ship.y - 30, `CLOSE! +${CFG.pointsNearMiss}`, CFG.colours.ship);
        burst(world, ship.x, ship.y, CFG.colours.shipGlow, 6, 120);
        events.push('nearmiss');
      }
    } else if (dist > touch + CFG.nearMissGap + 60) {
      rock.nearMissGiven = false;
    }
  }

  return events;
}

// Reset for an instant restart: same seed rules, fresh field, score kept only
// as the best.
export function resetWorld(world) {
  const best = Math.max(world.best, world.score);
  const fresh = createWorld(world.seed);
  fresh.best = best;
  fresh.screen = 'play';
  return fresh;
}
