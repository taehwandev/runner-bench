// The 30 s shot list as pure data + a pure evaluator (no DOM / renderer).
// cameraAt(t) returns position, look target, vertical fov, exposure, the
// active shot and the black-fade amount.
import { DURATION } from './config.js';
import { fbm1 } from './rng.js';

const easeInOut = (x) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, x)));
const easeOut = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 2.2);
const lerp = (a, b, k) => a + (b - a) * k;
const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

function bezier3(p0, p1, p2, k) {
  const a = lerp3(p0, p1, k);
  const b = lerp3(p1, p2, k);
  return lerp3(a, b, k);
}

export const SHOTS = [
  {
    // Low over the puddles, slowly walking down the alley toward the glow.
    name: 'alley-approach',
    start: 0,
    end: 11,
    ease: easeInOut,
    path: [[0.32, 0.5, 21.5], [0.42, 1.0, 14.5], [0.08, 1.5, 6.2]],
    look: [[0.05, 1.45, -0.6], [0.0, 1.3, -0.6]],
    fov: [52, 46],
    exposure: 1.0,
    shake: 0.012,
  },
  {
    // Inside: open on the hanging bulb and the steam in its light, then tilt
    // down onto the tteokbokki pan and eomuk skewers.
    name: 'counter-steam',
    start: 11,
    end: 17.5,
    ease: easeInOut,
    path: [[-1.2, 1.36, -0.62], [-1.08, 1.3, -0.8], [-0.92, 1.22, -0.96]],
    look: [[0.05, 1.72, -1.0], [0.28, 1.12, -1.6]],
    fov: [44, 40],
    exposure: 0.9,
    shake: 0.004,
  },
  {
    // Reverse angle from inside: bulb, drips off the tarp lip, rain-filled alley.
    name: 'inside-looking-out',
    start: 17.5,
    end: 22.5,
    ease: easeInOut,
    path: [[-0.62, 1.22, -1.18], [-0.52, 1.17, -0.96], [-0.36, 1.12, -0.74]],
    look: [[0.35, 1.12, 8.0], [0.15, 1.02, 8.0]],
    fov: [54, 50],
    exposure: 1.05,
    shake: 0.005,
  },
  {
    // Pull back and crane up: the tent becomes a small warm light in the rain.
    name: 'crane-pullback',
    start: 22.5,
    end: DURATION,
    ease: easeOut,
    path: [[0.25, 1.25, 2.6], [0.2, 2.6, 8.0], [0.0, 6.4, 15.5]],
    look: [[0.0, 1.15, -0.6], [0.0, 0.8, -0.8]],
    fov: [44, 50],
    exposure: 1.1,
    shake: 0.006,
  },
];

export const FADE_IN = 2.2;
export const FADE_OUT = 2.4;

export function shotIndexAt(t) {
  for (let i = SHOTS.length - 1; i >= 0; i--) if (t >= SHOTS[i].start) return i;
  return 0;
}

export function cameraAt(tRaw) {
  const t = Math.min(DURATION, Math.max(0, tRaw));
  const index = shotIndexAt(t);
  const s = SHOTS[index];
  const local = (t - s.start) / (s.end - s.start);
  const k = s.ease(local);
  const pos = bezier3(s.path[0], s.path[1], s.path[2], k);
  const look = lerp3(s.look[0], s.look[1], k);
  // Handheld breathing: low-frequency seeded noise, independent of frame rate.
  const a = s.shake;
  pos[0] += a * fbm1(t * 0.7, 1 + index);
  pos[1] += a * fbm1(t * 0.9, 5 + index);
  look[0] += a * 6 * fbm1(t * 0.45, 9 + index);
  look[1] += a * 4 * fbm1(t * 0.5, 13 + index);
  const fov = lerp(s.fov[0], s.fov[1], k);
  const fadeIn = Math.min(1, t / FADE_IN);
  const fadeOut = Math.min(1, (DURATION - t) / FADE_OUT);
  const fade = 1 - easeInOut(Math.min(fadeIn, fadeOut));
  return { t, index, shot: index + 1, name: s.name, pos, look, fov, exposure: s.exposure, fade, local };
}
