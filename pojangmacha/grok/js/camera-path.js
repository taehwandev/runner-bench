import { mix3 } from "./vec.js";
import { shotAt, shotProgress } from "./timing.js";

export function cameraPose(t) {
  const shot = shotAt(t);
  const u = shotProgress(t, shot);
  return {
    shot: shot.id,
    position: mix3(shot.from.position, shot.to.position, u),
    target: mix3(shot.from.target, shot.to.target, u),
    fov: shot.from.fov + (shot.to.fov - shot.from.fov) * u,
  };
}

export function poseDistance(a, b) {
  const dx = a.position[0] - b.position[0];
  const dy = a.position[1] - b.position[1];
  const dz = a.position[2] - b.position[2];
  return Math.hypot(dx, dy, dz);
}
