// Seeded random numbers (mulberry32) so a screenshot seed always replays the
// same field, and small helpers shared by the world and the shot staging.

export function mulberry32(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A number in [min, max).
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// An integer in [min, max] inclusive.
export function intRange(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}

// A random angle in radians.
export function angle(rng) {
  return rng() * Math.PI * 2;
}

// A point somewhere inside the playfield, keeping `margin` from the edges.
export function fieldPoint(rng, width, height, margin) {
  return {
    x: range(rng, margin, width - margin),
    y: range(rng, margin, height - margin),
  };
}
