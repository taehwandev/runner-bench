// Steam rising from the pots: soft rotating billboards, back-lit by the bulb
// (forward scattering), drifting toward the open front of the tent.
import * as THREE from 'three';
import { SEED, STEAM_EMITTERS } from './config.js';
import { PARTICLE_LIGHT_GLSL } from './particleLight.js';
import { instancedQuads, particleMesh } from './quads.js';
import { steamPuff } from './textures.js';

const vertex = /* glsl */ `
attribute vec4 aSeed;
attribute vec4 aEmitter; // xyz, radius
attribute vec2 aParams;  // rate, size
uniform float uTime;
uniform vec3 uCam, uBulbPos;
varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying float vRot;
${PARTICLE_LIGHT_GLSL}
void main() {
  float life = 3.6;
  float a = fract(uTime * aParams.x / life + aSeed.x);
  float ph = aSeed.y * 6.2831;
  vec3 base = aEmitter.xyz + vec3(cos(ph), 0.0, sin(ph)) * aEmitter.w * sqrt(aSeed.z);
  vec3 c = base;
  c.y += 1.05 * pow(a, 0.8);
  c.x += 0.14 * a * sin(a * 3.5 + ph + uTime * 0.6) + 0.05 * a;
  c.z += 0.32 * a * a + 0.07 * a * cos(a * 2.7 + ph * 1.3 + uTime * 0.45);
  float size = (0.05 + 0.3 * a) * aParams.y;
  vec3 toCam = normalize(uCam - c);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
  vec3 up = cross(toCam, right);
  vec3 p = c + (right * position.x + up * position.y) * size;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  vUv = position.xy + 0.5;
  vRot = ph + a * (aSeed.w > 0.5 ? 1.4 : -1.4);
  vec3 toLight = normalize(uBulbPos - c);
  float scatter = 1.0 + 3.0 * pow(max(0.0, dot(-toCam, toLight)), 5.0);
  vColor = (pjParticleLight(c) * 1.1 + vec3(0.12, 0.12, 0.13)) * scatter;
  float fade = smoothstep(0.0, 0.12, a) * (1.0 - smoothstep(0.4, 1.0, a));
  float roof = 1.0 - smoothstep(2.2, 2.5, c.y);
  float near = smoothstep(0.12, 0.45, length(uCam - c));
  vAlpha = 0.3 * fade * roof * near;
}
`;

const fragment = /* glsl */ `
uniform sampler2D uPuff;
varying vec2 vUv;
varying vec3 vColor;
varying float vAlpha;
varying float vRot;
void main() {
  vec2 q = vUv - 0.5;
  float s = sin(vRot), c = cos(vRot);
  q = mat2(c, -s, s, c) * q + 0.5;
  float d = texture2D(uPuff, q).r;
  float a = vAlpha * d;
  gl_FragColor = vec4(vColor, a);
}
`;

export function createSteam(particleUniforms, emitterPositions, bulbUniforms) {
  const total = STEAM_EMITTERS.reduce((n, e) => n + e.count, 0);
  const geo = instancedQuads(total, SEED + 404);
  const em = new Float32Array(total * 4);
  const pr = new Float32Array(total * 2);
  let i = 0;
  STEAM_EMITTERS.forEach((e, k) => {
    const p = emitterPositions[k];
    for (let j = 0; j < e.count; j++, i++) {
      em.set([p.x, p.y, p.z, e.radius], i * 4);
      pr.set([e.rate, e.size], i * 2);
    }
  });
  geo.setAttribute('aEmitter', new THREE.InstancedBufferAttribute(em, 4));
  geo.setAttribute('aParams', new THREE.InstancedBufferAttribute(pr, 2));
  const mat = new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      ...particleUniforms,
      uTime: { value: 0 },
      uCam: { value: new THREE.Vector3() },
      uBulbPos: bulbUniforms.uBulbPos,
      uPuff: { value: steamPuff() },
    },
    transparent: true,
    depthWrite: false,
  });
  const mesh = particleMesh(geo, mat);
  mesh.renderOrder = 7;
  return {
    object: mesh,
    update(t, camera) {
      mat.uniforms.uTime.value = t;
      mat.uniforms.uCam.value.copy(camera.position);
    },
  };
}
