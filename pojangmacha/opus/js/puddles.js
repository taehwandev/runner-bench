// Planar reflection over the alley floor. Puddles (from the seeded mask) get
// a sharp mirror broken by rain ripples; the rest of the wet asphalt gets a
// faint, vertically smeared reflection.
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { FOG } from './config.js';
import { PUDDLE_MAP } from './textures.js';

const PuddleShader = {
  name: 'PuddleShader',
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    tMask: { value: null },
    uRect: { value: new THREE.Vector4() },
    uTime: { value: 0 },
    uFogDensity: { value: FOG.density },
    uCam: { value: new THREE.Vector3() },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorld;
    varying float vDepth;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vDepth = -mv.z;
      gl_Position = projectionMatrix * mv;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform sampler2D tMask;
    uniform vec4 uRect;
    uniform float uTime;
    uniform float uFogDensity;
    uniform vec3 uCam;
    varying vec4 vUv;
    varying vec3 vWorld;
    varying float vDepth;

    float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float vn(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      vec2 u = f * f * (3.0 - 2.0 * f);
      return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y);
    }
    // Sum of expanding raindrop rings around the 3x3 neighbouring cells.
    vec2 ripples(vec2 p, float t) {
      vec2 n = vec2(0.0);
      vec2 cell = floor(p);
      for (int i = -1; i <= 1; i++) {
        for (int j = -1; j <= 1; j++) {
          vec2 c = cell + vec2(float(i), float(j));
          float period = 0.55 + h(c) * 0.7;
          float cyc = t / period + h(c + 3.7);
          float idx = floor(cyc);
          float age = fract(cyc);
          vec2 center = c + vec2(h(c + idx * 0.37), h(c + idx * 1.91 + 5.0));
          vec2 d = p - center;
          float r = length(d);
          float x = r - age * 0.95;
          float w = sin(clamp(x * 28.0, -3.1416, 3.1416)) * exp(-x * x * 90.0) * (1.0 - age) * (1.0 - age);
          n += d / (r + 1e-3) * w;
        }
      }
      return n;
    }
    void main() {
      vec2 muv = vec2((vWorld.x - uRect.x) / uRect.z, (vWorld.z - uRect.y) / uRect.w);
      float water = texture2D(tMask, muv).r;
      vec2 rip = ripples(vWorld.xz * 4.5, uTime) + 0.6 * ripples(vWorld.xz * 7.0 + 13.0, uTime * 1.13);
      vec2 wob = vec2(vn(vWorld.xz * 3.0) - 0.5, vn(vWorld.xz * 3.0 + 9.0) - 0.5);
      vec4 uv = vUv;
      uv.xy += (rip * 0.018 * water + wob * mix(0.03, 0.006, water)) * uv.w;

      // Sharp tap for standing water, a vertical smear for the wet asphalt.
      vec3 sharp = texture2DProj(tDiffuse, uv).rgb;
      vec3 smear = vec3(0.0);
      for (int k = -3; k <= 3; k++) {
        vec4 o = uv;
        o.y += float(k) * 0.012 * uv.w;
        o.x += (vn(vWorld.xz * 11.0 + float(k)) - 0.5) * 0.01 * uv.w;
        smear += texture2DProj(tDiffuse, o).rgb;
      }
      smear /= 7.0;
      vec3 refl = min(mix(smear, sharp, smoothstep(0.15, 0.6, water)), vec3(1.6));

      vec3 v = normalize(uCam - vWorld);
      float fres = 0.12 + 0.88 * pow(1.0 - clamp(v.y, 0.0, 1.0), 4.0);
      float damp = 0.04 + 0.1 * vn(vWorld.xz * 1.3);
      float strength = mix(damp, 0.95, water) * mix(0.35, 1.0, fres);
      float fog = exp(-uFogDensity * uFogDensity * vDepth * vDepth);
      gl_FragColor = vec4(refl * color * strength * fog, 1.0);
    }
  `,
};

export function createPuddles({ mask, width, depth, center, resolution }) {
  const geo = new THREE.PlaneGeometry(width, depth);
  const reflector = new Reflector(geo, {
    shader: PuddleShader,
    color: 0xd8dde6,
    textureWidth: resolution.x,
    textureHeight: resolution.y,
    clipBias: 0.002,
    multisample: 0,
  });
  reflector.rotation.x = -Math.PI / 2;
  reflector.position.set(center.x, 0.004, center.z);
  const m = reflector.material;
  m.uniforms.tMask.value = mask;
  m.uniforms.uRect.value.set(PUDDLE_MAP.x0, PUDDLE_MAP.z0, PUDDLE_MAP.w, PUDDLE_MAP.d);
  m.transparent = true;
  m.blending = THREE.AdditiveBlending;
  m.depthWrite = false;
  reflector.renderOrder = 1;
  return {
    object: reflector,
    setResolution(w, h) {
      reflector.getRenderTarget().setSize(w, h);
    },
    update(t, camera) {
      m.uniforms.uTime.value = t;
      m.uniforms.uCam.value.copy(camera.position);
    },
  };
}
