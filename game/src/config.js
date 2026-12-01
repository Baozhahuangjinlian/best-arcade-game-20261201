// Comet Courier — every tuning number and colour in one place.
// Change a value here and the whole game follows; no magic numbers elsewhere.

export const CFG = {
  // Logical playfield. The canvas is exactly this size; CSS scales it to fit.
  viewWidth: 1280,
  viewHeight: 800,

  // Ship handling.
  shipRadius: 15,
  thrust: 620, // px/s^2 while a direction key (or the mouse) is held
  drag: 0.55, // velocity kept per second while coasting (exponential)
  maxSpeed: 430,
  dashSpeed: 780, // speed set by a dash
  dashTime: 0.22, // seconds of dash burst
  dashCooldown: 2.0, // seconds before the next dash
  dashInvulnerable: 0.55, // seconds of protection during/after a dash
  hitInvulnerable: 2.0, // seconds of protection after losing a life
  startLives: 3,
  maxCarry: 5, // parcels the ship can hold at once

  // Parcels and the beacon.
  parcelRadius: 13,
  parcelDrift: 26, // parcels drift slowly across the field
  parcelsOnField: 7, // parcels kept on the field at once
  beaconRadius: 48,
  beaconMinGap: 340, // new beacon must be at least this far from the ship

  // Asteroids.
  asteroidMinRadius: 17,
  asteroidMaxRadius: 42,
  asteroidBaseSpeed: 42,
  asteroidSpeedPerWave: 9,
  asteroidSpin: 1.4, // radians per second, scaled by size
  nearMissGap: 30, // extra ring beyond touching distance that counts as close

  // Waves. Wave N fields (4 + 2N) asteroids and needs (3 + N) deliveries to clear.
  asteroidsBase: 4,
  asteroidsPerWave: 2,
  deliveriesBase: 3,

  // Scoring.
  pointsPickup: 10,
  pointsPerParcelDelivered: 50,
  pointsNearMiss: 5,
  pointsWaveClearPerWave: 100,

  // Feel.
  shakeOnHit: 15, // pixels of screen shake on losing a life
  shakeDecay: 34, // shake lost per second

  // Palette — deep navy space, cyan ship, gold cargo, green beacon, red-rimmed rock.
  colours: {
    spaceTop: '#070d24',
    spaceBottom: '#0d1533',
    star: '#cdd8ff',
    ship: '#37e6ff',
    shipGlow: '#9ff3ff',
    trail: '#1fb6d6',
    parcel: '#ffc93c',
    parcelGlow: '#ffe9a3',
    beacon: '#3dffa0',
    beaconRing: '#0f7a4d',
    asteroid: '#8a7a68',
    asteroidDark: '#5d5347',
    asteroidRim: '#ff5a4e',
    text: '#f2f6ff',
    dimText: '#9fb0d8',
    danger: '#ff6b5e',
    gold: '#ffc93c',
  },
};
