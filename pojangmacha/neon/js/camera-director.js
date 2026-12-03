/**
 * Deterministic 30-second 4-shot camera director for 9:16 portrait framing.
 *
 * Shots:
 *  1 (0.0s – 10.0s): Slow dolly approach down the rain-slicked alley toward the glowing tent.
 *  2 (10.0s – 18.5s): Intimate tracking close-up across the counter, steaming oden pot, tteokbokki pan & bulb.
 *  3 (18.5s – 23.5s): Low-angle foreground puddle reflection & plastic stools looking into the warm tent.
 *  4 (23.5s – 30.0s): Meditative crane pull-back up and down the alley into the rainy night.
 */

import * as THREE from 'three';

export const DURATION = 30.0;

const SHOTS = [
  {
    id: 1,
    name: 'alley-approach',
    start: 0.0,
    end: 10.0,
    posStart: new THREE.Vector3(0.14, 1.36, 10.6),
    posEnd: new THREE.Vector3(-0.14, 1.24, 4.45),
    lookStart: new THREE.Vector3(0.0, 1.30, 0.1),
    lookEnd: new THREE.Vector3(0.0, 1.22, -0.15),
    fovStart: 47,
    fovEnd: 44,
    ease: 'sineInOut',
  },
  {
    id: 2,
    name: 'counter-steam',
    start: 10.0,
    end: 18.5,
    posStart: new THREE.Vector3(-0.88, 1.46, 1.92),
    posEnd: new THREE.Vector3(0.76, 1.40, 1.76),
    lookStart: new THREE.Vector3(-0.10, 1.24, -0.34),
    lookEnd: new THREE.Vector3(0.08, 1.22, -0.34),
    fovStart: 42,
    fovEnd: 40,
    ease: 'sineInOut',
  },
  {
    id: 3,
    name: 'puddle-stools',
    start: 18.5,
    end: 23.5,
    posStart: new THREE.Vector3(0.74, 0.44, 4.25),
    posEnd: new THREE.Vector3(0.32, 0.62, 3.62),
    lookStart: new THREE.Vector3(0.04, 0.72, 0.35),
    lookEnd: new THREE.Vector3(0.0, 0.88, 0.10),
    fovStart: 46,
    fovEnd: 44,
    ease: 'smoothstep',
  },
  {
    id: 4,
    name: 'rain-pullback',
    start: 23.5,
    end: 30.0,
    posStart: new THREE.Vector3(-0.28, 1.44, 4.45),
    posEnd: new THREE.Vector3(0.04, 2.28, 11.2),
    lookStart: new THREE.Vector3(0.0, 1.28, -0.15),
    lookEnd: new THREE.Vector3(0.0, 1.34, -0.10),
    fovStart: 46,
    fovEnd: 50,
    ease: 'cubicOut',
  },
];

function applyEase(u, mode) {
  const x = Math.min(1, Math.max(0, u));
  if (mode === 'sineInOut') {
    return 0.5 - 0.5 * Math.cos(Math.PI * x);
  }
  if (mode === 'cubicOut') {
    return 1 - Math.pow(1 - x, 3);
  }
  return x * x * (3 - 2 * x);
}

const _pos = new THREE.Vector3();
const _look = new THREE.Vector3();

/**
 * Compute deterministic shot index (1..4) and apply camera transform for time t in [0, 30].
 */
export function updateCameraForTime(camera, t) {
  const clamped = Math.min(DURATION, Math.max(0, t));

  let active = SHOTS[SHOTS.length - 1];
  for (let i = 0; i < SHOTS.length; i++) {
    const s = SHOTS[i];
    if (clamped < s.end || i === SHOTS.length - 1) {
      active = s;
      break;
    }
  }

  const span = Math.max(0.0001, active.end - active.start);
  const rawU = (clamped - active.start) / span;
  const u = applyEase(rawU, active.ease);

  _pos.lerpVectors(active.posStart, active.posEnd, u);
  _look.lerpVectors(active.lookStart, active.lookEnd, u);

  // Very subtle deterministic handheld breathing (zero at endpoints)
  const breathAmp = Math.sin(rawU * Math.PI) * 0.010;
  _pos.x += Math.sin(clamped * 0.85 + active.id) * breathAmp;
  _pos.y += Math.cos(clamped * 1.12 + active.id * 2.1) * breathAmp * 0.7;

  const fov = THREE.MathUtils.lerp(active.fovStart, active.fovEnd, u);
  if (Math.abs(camera.fov - fov) > 0.001) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }

  camera.position.copy(_pos);
  camera.lookAt(_look);

  return active.id;
}
