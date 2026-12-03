// Cheap analytic lighting shared by rain, drips, splashes and steam: a sum of
// point sources (positions/colours updated each frame by lighting.js).
import * as THREE from 'three';

export const MAX_PARTICLE_LIGHTS = 8;

export function createParticleLightUniforms() {
  return {
    uPLightPos: { value: Array.from({ length: MAX_PARTICLE_LIGHTS }, () => new THREE.Vector3(0, -100, 0)) },
    uPLightCol: { value: Array.from({ length: MAX_PARTICLE_LIGHTS }, () => new THREE.Vector3()) },
    uAmbient: { value: new THREE.Vector3(0.05, 0.065, 0.09) },
  };
}

export const PARTICLE_LIGHT_GLSL = /* glsl */ `
uniform vec3 uPLightPos[${MAX_PARTICLE_LIGHTS}];
uniform vec3 uPLightCol[${MAX_PARTICLE_LIGHTS}];
uniform vec3 uAmbient;
vec3 pjParticleLight(vec3 p) {
  vec3 c = uAmbient;
  for (int i = 0; i < ${MAX_PARTICLE_LIGHTS}; i++) {
    vec3 d = uPLightPos[i] - p;
    c += uPLightCol[i] / (0.35 + dot(d, d));
  }
  return c;
}
`;

export const FOG_GLSL = /* glsl */ `
uniform float uFogDensity;
float pjFog(float viewDepth) {
  return 1.0 - exp(-uFogDensity * uFogDensity * viewDepth * viewDepth);
}
`;
