// Raindrop impacts on the floor: expanding rings + a short bright crown,
// re-seeded each cycle so they never repeat in place.
import * as THREE from 'three';
import { ALLEY, FOG, SEED } from './config.js';
import { FOG_GLSL, PARTICLE_LIGHT_GLSL } from './particleLight.js';
import { instancedQuads, particleMesh } from './quads.js';
import { TENT_ROOF_GLSL } from './rain.js';

const vertex = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime, uHalfW, uWindow;
uniform vec3 uCam;
varying vec3 vColor;
varying vec2 vQuad;
varying float vAge;
varying float vAlpha;
${PARTICLE_LIGHT_GLSL}
${FOG_GLSL}
${TENT_ROOF_GLSL}
float h1(float n) { return fract(sin(n * 78.233 + 12.9) * 43758.5453); }
void main() {
  float period = 0.45 + aSeed.w * 0.6;
  float cyc = uTime / period + aSeed.z;
  float idx = floor(cyc);
  vAge = fract(cyc);
  float zmin = uCam.z - uWindow * 0.85;
  float x = -uHalfW + 0.08 + fract(aSeed.x + h1(idx + aSeed.y * 17.0)) * (2.0 * uHalfW - 0.16);
  float z = zmin + mod(aSeed.y * uWindow * 5.0 + h1(idx * 1.7 + aSeed.x * 9.0) * 3.0 - zmin, uWindow);
  vec3 c = vec3(x, 0.012, z);
  float size = 0.09 + 0.05 * aSeed.w;
  vec3 p = c + vec3(position.x * size, 0.0, position.y * size);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = pjUnderTent(vec3(x, 0.5, z)) ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;
  vQuad = position.xy;
  vColor = pjParticleLight(c + vec3(0.0, 0.3, 0.0)) * 1.4;
  vAlpha = (1.0 - pjFog(-mv.z)) * smoothstep(0.3, 1.2, length(uCam - c));
}
`;

const fragment = /* glsl */ `
varying vec3 vColor;
varying vec2 vQuad;
varying float vAge;
varying float vAlpha;
void main() {
  float r = length(vQuad) * 2.0;
  float ringR = 0.15 + vAge * 0.85;
  float ring = exp(-pow((r - ringR) * 14.0, 2.0)) * (1.0 - vAge);
  float crown = exp(-r * r * 40.0) * (1.0 - smoothstep(0.0, 0.18, vAge)) * 2.0;
  float a = vAlpha * (ring * 0.5 + crown);
  gl_FragColor = vec4(vColor * a, a);
}
`;

export function createSplashes(particleUniforms) {
  const geo = instancedQuads(2600, SEED + 303);
  const mat = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      ...particleUniforms,
      uTime: { value: 0 },
      uHalfW: { value: ALLEY.halfWidth },
      uWindow: { value: 26 },
      uCam: { value: new THREE.Vector3() },
      uFogDensity: { value: FOG.density },
      uTent: { value: new THREE.Vector4(1.5, -2.4, 1.12, 2.55) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const mesh = particleMesh(geo, mat);
  mesh.renderOrder = 4;
  return {
    object: mesh,
    update(t, camera) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uCam.value.copy(camera.position);
    },
  };
}
