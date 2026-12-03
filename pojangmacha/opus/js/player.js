// Playback state machine (no DOM, no renderer): idle -> playing -> ended.
// Time is derived from a wall clock but clamped to [0, DURATION]; every frame
// is rendered from that time alone, so frame rate never changes the motion.
import { DURATION } from './config.js';

export function createPlayer(now = () => performance.now()) {
  let state = 'idle'; // 'idle' | 'playing' | 'ended' | 'scrub'
  let time = 0;
  let startedAt = 0;
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn(state, time));

  return {
    get state() {
      return state;
    },
    get playing() {
      return state === 'playing';
    },
    get time() {
      return time;
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    play() {
      time = 0;
      startedAt = now();
      state = 'playing';
      emit();
    },
    seek(t) {
      time = Math.min(DURATION, Math.max(0, Number(t) || 0));
      if (time >= DURATION) state = 'ended';
      else if (state === 'playing') startedAt = now() - time * 1000;
      else state = 'scrub';
      emit();
      return time;
    },
    // Advance from the wall clock; returns true when the state changed.
    tick() {
      if (state !== 'playing') return false;
      time = Math.min(DURATION, (now() - startedAt) / 1000);
      if (time >= DURATION) {
        state = 'ended';
        emit();
        return true;
      }
      return false;
    },
  };
}
