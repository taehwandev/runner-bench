import { RAIN, TENT } from "./config.js";
import { hash, lerp } from "./hash.js";

export function rainDrop(index, time) {
  const x = lerp(RAIN.x0, RAIN.x1, hash(index * 5 + 1));
  const z = lerp(RAIN.z0, RAIN.z1, hash(index * 5 + 2));
  const speed = lerp(RAIN.speed0, RAIN.speed1, hash(index * 5 + 3));
  const length = lerp(RAIN.len0, RAIN.len1, hash(index * 5 + 4));
  const phase = hash(index * 5 + 5) * RAIN.span;
  const y = RAIN.top - ((phase + speed * time) % RAIN.span);
  return { x, y, z, length, hidden: insideTent(x, y, z) };
}

export function insideTent(x, y, z) {
  return x > TENT.min[0] && x < TENT.max[0]
    && y > TENT.min[1] && y < TENT.max[1]
    && z > TENT.min[2] && z < TENT.max[2];
}
