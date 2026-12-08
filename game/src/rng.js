// A tiny deterministic random stream (mulberry32) so every staged screenshot and
// every simulated match replays exactly from its seed.
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Random point inside a range, from the stream. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

/** Random whole number from min to max inclusive, from the stream. */
export function rangeInt(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}
