export function bulbGain(t) {
  return 0.93 + Math.sin(t * 13.0) * 0.045 + Math.sin(t * 31.7) * 0.02;
}
