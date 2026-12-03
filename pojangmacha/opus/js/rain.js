// Rain streaks: camera-facing motion-blurred quads, lit by nearby lights,
// removed under the tent roof and inside the walls.
import * as THREE from 'three';
import { ALLEY, FOG, RAIN, SEED, TENT } from './config.js';
import { FOG_GLSL, PARTICLE_LIGHT_GLSL } from './particleLight.js';
import { instancedQuads, particleMesh } from './quads.js';

export const TENT_ROOF_GLSL = /* glsl */ `
uniform vec4 uTent; // halfWidth, zBack, zFront(overhang), ridge
bool pjUnderTent(vec3 p) {
  float t = clamp(abs(p.x) / uTent.x, 0.0, 1.0);
  float roof = 1.98 + (uTent.w - 1.98) * (1.0 - t * t);
  return abs(p.x) < uTent.x + 0.06 && p.z > uTent.y - 0.05 && p.z < uTent.z + 0.02 && p.y < roof + 0.02;
}
`;

const vertex = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime, uTop, uSpeed, uHalfW, uWindow;
uniform vec3 uWind, uCam;
varying vec3 vColor;
varying vec2 vQuad;
varying float vAlpha;
${PARTICLE_LIGHT_GLSL}
${FOG_GLSL}
${TENT_ROOF_GLSL}
void main() {
  float speed = uSpeed * (0.82 + 0.36 * aSeed.w);
  float fallen = mod(uTime * speed + aSeed.z * uTop * 7.0, uTop);
  float y = uTop - fallen;
  float drift = fallen / speed;
  float zmin = uCam.z - uWindow * 0.82;
  float z = zmin + mod(aSeed.y * uWindow * 3.0 - zmin, uWindow) + uWind.z * drift;
  float x = -uHalfW - 0.4 + aSeed.x * (2.0 * uHalfW + 0.4) + uWind.x * drift;
  vec3 head = vec3(x, y, z);

  vec3 dir = normalize(vec3(uWind.x, -speed, uWind.z));
  float len = speed * 0.045;
  vec3 toCam = uCam - head;
  float dist = length(toCam);
  vec3 side = normalize(cross(dir, toCam));
  float width = max(0.004, dist * 0.0011);
  vec3 p = head - dir * position.y * len + side * position.x * width;

  bool hidden = pjUnderTent(head) || abs(x) > uHalfW - 0.02 || dist < 0.12;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = hidden ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mv;

  vQuad = position.xy;
  vColor = pjParticleLight(head) * 4.5;
  // Thin far streaks are widened to stay >= ~1px; keep their energy constant.
  vAlpha = (0.32 + 0.3 * aSeed.w) * min(1.0, 0.004 / width + 0.25) * (1.0 - pjFog(-mv.z));
}
`;

const fragment = /* glsl */ `
varying vec3 vColor;
varying vec2 vQuad;
varying float vAlpha;
void main() {
  float along = sin(3.14159 * clamp(vQuad.y, 0.0, 1.0));
  float across = 1.0 - pow(abs(vQuad.x) * 2.0, 2.0);
  float a = vAlpha * along * across;
  gl_FragColor = vec4(vColor * a, a);
}
`;

export function createRain(particleUniforms) {
  const geo = instancedQuads(RAIN.count, SEED + 101, { corners: 'base' });
  const mat = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      ...particleUniforms,
      uTime: { value: 0 },
      uTop: { value: RAIN.top },
      uSpeed: { value: RAIN.speed },
      uHalfW: { value: ALLEY.halfWidth },
      uWindow: { value: RAIN.depthWindow },
      uWind: { value: new THREE.Vector3(...RAIN.wind) },
      uCam: { value: new THREE.Vector3() },
      uFogDensity: { value: FOG.density },
      uTent: { value: new THREE.Vector4(TENT.halfWidth + 0.05, TENT.zBack - 0.06, TENT.zOverhang, TENT.ridge) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = particleMesh(geo, mat);
  mesh.renderOrder = 5;
  return {
    object: mesh,
    update(t, camera) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uCam.value.copy(camera.position);
    },
  };
}
