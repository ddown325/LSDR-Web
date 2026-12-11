/* LSDR-Web — seeded pseudo-random number generator.
 *
 * Every dream layout, texture pattern and journal line is generated from a
 * seed derived from the day number, so day 173 is always day 173.
 * (mulberry32 — small, fast, good enough quality for dream worlds.)
 */

export class Rng {
  constructor(seed) {
    this.s = (seed >>> 0) || 1;
  }

  /** float in [0, 1) */
  next() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** float in [a, b) */
  range(a, b) {
    return a + (b - a) * this.next();
  }

  /** integer in [0, n) */
  int(n) {
    return Math.floor(this.next() * n);
  }

  pick(arr) {
    return arr[this.int(arr.length)];
  }

  chance(p) {
    return this.next() < p;
  }

  oneIn(n) {
    return this.int(n) === 0;
  }

  /** Fisher-Yates, in place. */
  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      const t = arr[i];
      arr[i] = arr[j];
      arr[j] = t;
    }
    return arr;
  }
}

/** Mix several integers (day, link counter, ...) into one seed. */
export function hashSeed(...nums) {
  let h = 2166136261 >>> 0;
  for (const n of nums) {
    h = Math.imul(h ^ (n >>> 0), 16777619) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0x85ebca6b) >>> 0;
    h ^= h >>> 16;
  }
  return h >>> 0;
}
