// Lights driven by named Blender empties, the swinging bulb with its
// deterministic flicker, and the uniforms that feed particle/tarp shaders.
import * as THREE from 'three';
import { COLORS, LIGHTS, TARP_SPILL, TENT } from './config.js';
import { createParticleLightUniforms, MAX_PARTICLE_LIGHTS } from './particleLight.js';
import { noise1 } from './rng.js';

// Short brown-outs of the bulb (seconds, duration, depth).
const FLICKERS = [
  [6.3, 0.22, 0.45],
  [16.9, 0.35, 0.6],
  [26.2, 0.18, 0.4],
];

export function bulbPowerAt(t) {
  let p = 1 + 0.035 * noise1(t * 7.0, 3) + 0.02 * noise1(t * 23.0, 4);
  for (const [s, d, depth] of FLICKERS) {
    if (t > s && t < s + d) {
      const k = (t - s) / d;
      const stutter = 0.5 + 0.5 * Math.sign(Math.sin(k * 31.0 + s));
      p *= 1 - depth * Math.sin(Math.PI * k) * (0.6 + 0.4 * stutter);
    }
  }
  return p;
}

export function createBulbUniforms() {
  return { uBulbPos: { value: new THREE.Vector3(0, 1.82, -0.9) }, uBulbPower: { value: 1 }, uTarpGlow: { value: 1 } };
}

export function createLighting(scene, nodes, bulbMaterial, bulbUniforms) {
  const particleUniforms = createParticleLightUniforms();
  const bulbBase = bulbMaterial.color.clone();

  scene.add(new THREE.HemisphereLight(0x22324d, 0x080706, 0.18));
  const moon = new THREE.DirectionalLight(0x5a74a8, 0.12);
  moon.position.set(-3, 12, 6);
  scene.add(moon);

  const lights = LIGHTS.map((def) => {
    const node = nodes[def.node];
    const light = new THREE.PointLight(new THREE.Color(...def.color), def.intensity, def.distance, 2);
    if (def.shadow) {
      light.castShadow = true;
      light.shadow.mapSize.set(1024, 1024);
      light.shadow.bias = -0.0025;
      light.shadow.normalBias = 0.02;
      light.shadow.radius = 3;
      light.shadow.camera.near = 0.05;
      light.shadow.camera.far = 30;
    }
    scene.add(light);
    return { def, light, node };
  });

  const spill = TARP_SPILL.map((s) => {
    const light = new THREE.PointLight(new THREE.Color(...COLORS.tarpGlow), s.intensity, s.distance, 2);
    light.position.set(...s.pos);
    scene.add(light);
    return { s, light };
  });

  // Particle light table: bulb, 3 tarp glow points, then alley lights.
  const tableSources = [
    { get: () => lights[0].light.position, col: COLORS.bulb, k: 0.55, bulb: true },
    { get: () => new THREE.Vector3(0, 1.3, 1.5), col: COLORS.tarpGlow, k: 0.9, bulb: true },
    { get: () => new THREE.Vector3(-1.7, 1.4, -0.6), col: COLORS.tarpGlow, k: 0.5, bulb: true },
    { get: () => new THREE.Vector3(1.7, 1.4, -0.6), col: COLORS.tarpGlow, k: 0.5, bulb: true },
    ...lights.slice(1).map((l) => ({ get: () => l.light.position, col: l.def.color, k: 0.35 * l.def.intensity / 3 })),
  ].slice(0, MAX_PARTICLE_LIGHTS);

  const pivot = nodes.bulb_pivot;
  const pivotRest = pivot.rotation.clone();
  const tmp = new THREE.Vector3();

  return {
    particleUniforms,
    update(t, cameraPos) {
      const inside = Math.abs(cameraPos.x) < TENT.halfWidth && cameraPos.z < TENT.zOverhang && cameraPos.z > TENT.zBack;
      bulbUniforms.uTarpGlow.value = inside ? 0.38 : 0.8;
      // Bulb swings a little in the draught; its light follows the glass.
      pivot.rotation.set(
        pivotRest.x + 0.05 * Math.sin(t * 1.15) + 0.015 * Math.sin(t * 2.7 + 1.0),
        pivotRest.y,
        pivotRest.z + 0.035 * Math.sin(t * 0.83 + 2.0),
      );
      pivot.updateMatrixWorld(true);
      const power = bulbPowerAt(t);
      for (const { def, light, node } of lights) {
        node.getWorldPosition(tmp);
        light.position.copy(tmp);
        if (def.key === 'bulb') {
          light.intensity = def.intensity * power;
          bulbUniforms.uBulbPos.value.copy(tmp);
        } else {
          light.intensity = def.intensity * (def.node === 'light_sign_noraebang' ? 0.92 + 0.08 * Math.sign(Math.sin(t * 2.1)) : 1);
        }
      }
      bulbUniforms.uBulbPower.value = 0.35 + 0.65 * power;
      bulbMaterial.color.copy(bulbBase).multiplyScalar(power * power);
      for (const { s, light } of spill) light.intensity = s.intensity * (0.4 + 0.6 * power);
      tableSources.forEach((src, i) => {
        particleUniforms.uPLightPos.value[i].copy(src.get());
        const k = src.k * (src.bulb ? power : 1);
        particleUniforms.uPLightCol.value[i].set(src.col[0] * k, src.col[1] * k, src.col[2] * k);
      });
    },
  };
}
