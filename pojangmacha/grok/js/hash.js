// Integer hash in [0, 1). Same index always returns the same value.

export function hash(index) {
  let x = (index + 0x6d2b79f5) | 0;
  x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d);
  x = Math.imul(x ^ (x >>> 12), 0x297a2d39);
  x = Math.imul(x ^ (x >>> 15), 0x1c69b3f3);
  return ((x ^ (x >>> 15)) >>> 0) / 4294967296;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}
