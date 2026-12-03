import { DURATION } from "./config.js";
import { clampTime } from "./timing.js";

export function createPlayback() {
  return { time: 0, playing: false, origin: 0, stamp: 0 };
}

export function beginPlayback(now) {
  return { time: 0, playing: true, origin: 0, stamp: now };
}

export function advancePlayback(state, now) {
  if (!state.playing) return state;
  const time = state.origin + (now - state.stamp) / 1000;
  if (time >= DURATION) {
    return { time: DURATION, playing: false, origin: state.origin, stamp: state.stamp };
  }
  return { ...state, time };
}

export function seekPlayback(state, t, now) {
  const time = clampTime(t);
  if (time >= DURATION) {
    return { time: DURATION, playing: false, origin: DURATION, stamp: now };
  }
  if (!state.playing) return { ...state, time };
  return { time, playing: true, origin: time, stamp: now };
}
