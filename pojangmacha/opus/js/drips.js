// Water dripping off the tarp: drops swell at the eave / valance lip, then
// fall under gravity. Pure function of time.
import * as THREE from 'three';
import { FOG, SEED, TENT } from './config.js';
import { FOG_GLSL, PARTICLE_LIGHT_GLSL } from './particleLight.js';
import { instancedQuads, particleMesh } from './quads.js';

// Drip lines in three.js space: [start, end] of the lip each drop hangs from.
const LINES = [
  [[-TENT.halfWidth - 0.07, 1.93, TENT.zBack], [-TENT.halfWidth - 0.07, 1.93, TENT.zOverhang - 0.04]],
  [[TENT.halfWidth + 0.07, 1.93, TENT.zBack], [TENT.halfWidth + 0.07, 1.93, TENT.zOverhang - 0.04]],
  [[-TENT.halfWidth - 0.03, TENT.valanceBottom - 0.01, TENT.zOverhang + 0.01], [TENT.halfWidth + 0.03, TENT.valanceBottom - 0.01, TENT.zOverhang + 0.01]],
];

const vertex = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
uniform vec3 uCam;
uniform vec3 uA[3];
uniform vec3 uB[3];
varying vec3 vColor;
varying vec2 vQuad;
varying float vAlpha;
${PARTICLE_LIGHT_GLSL}
${FOG_GLSL}
float h1(float n) { return fract(sin(n * 91.345 + 47.1) * 43758.5453); }
void main() {
  int line = aSeed.y < 0.34 ? 0 : (aSeed.y < 0.68 ? 1 : 2);
  float period = 0.55 + aSeed.w * 1.4;
  float cyc = uTime / period + aSeed.z;
  float idx = floor(cyc);
  float age = fract(cyc) * period;
  float hang = period * 0.35;
  float u = fract(aSeed.x + (h1(idx + aSeed.x * 31.0) - 0.5) * 0.02);
  vec3 lip = mix(uA[line], uB[line], u);
  float tf = max(0.0, age - hang);
  float v = 9.81 * tf;
  float y = lip.y - 0.5 * 9.81 * tf * tf;
  vec3 head = vec3(lip.x, y, lip.z);
  float swell = clamp(age / hang, 0.0, 1.0);
  float len = tf > 0.0 ? max(0.014, v * 0.022) : 0.008 * swell;
  float width = tf > 0.0 ? 0.006 : 0.008 * swell;
  vec3 toCam = uCam - head;
  float dist = length(toCam);
  vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
  width = max(width, dist * 0.0012);
  vec3 p = head + vec3(0.0, 1.0, 0.0) * position.y * len + side * position.x * width;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  bool hidden = y < 0.0;
  gl_Position = hidden ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
  vQuad = position.xy;
  vColor = pjParticleLight(head) * 2.2;
  vAlpha = 0.75 * (1.0 - pjFog(-mv.z));
}
`;

const fragment = /* glsl */ `
varying vec3 vColor;
varying vec2 vQuad;
varying float vAlpha;
void main() {
  vec2 q = vec2(vQuad.x * 2.0, vQuad.y * 2.0 - 1.0);
  float a = vAlpha * (1.0 - smoothstep(0.4, 1.0, length(q)));
  gl_FragColor = vec4(vColor * a, a);
}
`;

export function createDrips(particleUniforms) {
  const geo = instancedQuads(420, SEED + 202, { corners: 'base' });
  const mat = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      ...particleUniforms,
      uTime: { value: 0 },
      uCam: { value: new THREE.Vector3() },
      uA: { value: LINES.map((l) => new THREE.Vector3(...l[0])) },
      uB: { value: LINES.map((l) => new THREE.Vector3(...l[1])) },
      uFogDensity: { value: FOG.density },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = particleMesh(geo, mat);
  mesh.renderOrder = 6;
  return {
    object: mesh,
    update(t, camera) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uCam.value.copy(camera.position);
    },
  };
}
