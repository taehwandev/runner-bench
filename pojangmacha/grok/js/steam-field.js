import { STEAM } from "./config.js";
import { hash } from "./hash.js";

export function steamPuff(emitterIndex, index, time, origin) {
  const life = STEAM.life;
  const phase = hash(emitterIndex * 80 + index * 3 + 1) * life;
  const age = ((time * (0.75 + hash(index + 9) * 0.35) + phase) % life);
  const u = age / life;
  const spread = (hash(emitterIndex * 17 + index + 4) - 0.5) * 0.1;
  const wobble = Math.sin(time * 1.35 + index * 0.7 + emitterIndex) * 0.06 * u;
  return {
    x: origin[0] + spread + wobble,
    y: origin[1] + u * STEAM.rise,
    z: origin[2] + Math.cos(time * 1.05 + index) * 0.045 * u,
    size: 0.16 + u * 0.48,
    alpha: Math.sin(u * Math.PI) * 0.7,
  };
}
