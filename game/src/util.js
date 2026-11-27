// util.js — small shared helpers for Turkey Run.
// No dependencies. Everything here is pure and deterministic except rand(),
// which the game seeds per run so replays and screenshots stay stable.

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

// Ease-out curve used for jumps, dashes and screen transitions.
export function easeOut(t) {
  return 1 - (1 - t) * (1 - t);
}

// Tiny mulberry32 PRNG: the game seeds it per level so a level's hazards
// and pickups are the same every time that level is played.
export function makeRng(seed) {
  let s = seed >>> 0;
  return function rand() {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function randRange(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

// Axis-aligned box overlap, the game's only collision test.
export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function formatScore(n) {
  return String(Math.max(0, Math.floor(n))).padStart(6, '0');
}

export function formatDistance(m) {
  return Math.max(0, Math.floor(m)) + 'm';
}
