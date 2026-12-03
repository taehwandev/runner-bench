import { DURATION, SHOTS } from "./config.js";

export function clampTime(t) {
  const value = Number(t);
  if (!Number.isFinite(value)) return 0;
  if (value < 0) return 0;
  if (value > DURATION) return DURATION;
  return value;
}

export function shotAt(t) {
  const time = clampTime(t);
  for (let i = SHOTS.length - 1; i >= 0; i -= 1) {
    if (time >= SHOTS[i].t0) return SHOTS[i];
  }
  return SHOTS[0];
}

export function smootherstep(u) {
  const x = Math.min(1, Math.max(0, u));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

export function shotProgress(t, shot) {
  const span = Math.max(0.001, shot.t1 - shot.t0 - (shot.settle || 0));
  return smootherstep((clampTime(t) - shot.t0) / span);
}
