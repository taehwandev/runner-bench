// Night sky dome, fog, and a tiny procedural environment map (dark city sky
// + orange tarp glow) so metals and glass have something to reflect.
import * as THREE from 'three';
import { COLORS, FOG } from './config.js';

export function createSky() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {},
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position.z = gl_Position.w;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), u.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), u.x), u.y);
      }
      void main() {
        float y = clamp(vDir.y, -0.2, 1.0);
        // low clouds lit from below by the city: warm-purple glow near the horizon
        vec3 zenith = vec3(0.006, 0.008, 0.015);
        vec3 horizon = vec3(0.03, 0.026, 0.038);
        vec3 c = mix(horizon, zenith, smoothstep(0.0, 0.7, y));
        vec2 p = vDir.xz / max(0.15, vDir.y) * 1.5;
        float cl = vn(p) * 0.6 + vn(p * 2.3) * 0.4;
        c *= 0.75 + 0.6 * cl;
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 16), mat);
  sky.renderOrder = -1;
  sky.frustumCulled = false;
  return sky;
}

export function applyFog(scene) {
  scene.fog = new THREE.FogExp2(FOG.color, FOG.density);
  scene.background = new THREE.Color(FOG.color);
}

export function createEnvironment(renderer) {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x05070c);
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(10, 6, 10),
    new THREE.MeshBasicMaterial({ color: 0x0a0d14, side: THREE.BackSide }),
  );
  env.add(box);
  const glow = (color, k, w, h, pos, rotY = 0) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos);
    m.rotation.y = rotY;
    env.add(m);
  };
  glow(COLORS.tarpGlow, 1.6, 8, 3, [0, 2.4, -4.5]);
  glow(COLORS.tarpGlow, 1.0, 8, 3, [-4.5, 1.5, 0], Math.PI / 2);
  glow(COLORS.tarpGlow, 1.0, 8, 3, [4.5, 1.5, 0], Math.PI / 2);
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ color: new THREE.Color(...COLORS.tarpGlow).multiplyScalar(1.3) }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 2.9;
  env.add(ceiling);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.25), new THREE.MeshBasicMaterial({ color: new THREE.Color(...COLORS.bulb).multiplyScalar(30) }));
  bulb.position.set(0.5, 2.6, 0.6);
  env.add(bulb);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const rt = pmrem.fromScene(env, 0.02);
  pmrem.dispose();
  return rt.texture;
}

// Soft additive halos around the bulb (glare) and inside the tent (haze).
export function createGlow(texture) {
  const make = (color, scale, opacity) => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: texture, color: new THREE.Color(...color), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    s.scale.setScalar(scale);
    return s;
  };
  const glare = make([1.0, 0.72, 0.45], 0.32, 1.0);
  const haze = make([1.0, 0.5, 0.18], 3.2, 0.16);
  glare.renderOrder = 8;
  haze.renderOrder = 8;
  glare.layers.set(1); // main camera only: the Reflector's camera sees layer 0
  haze.layers.set(1);
  const hazeOffset = new THREE.Vector3(0, -0.5, 0.3);
  return {
    objects: [glare, haze],
    update(bulbPos, power, cameraInside) {
      glare.position.copy(bulbPos);
      haze.position.copy(bulbPos).add(hazeOffset);
      glare.material.opacity = 0.55 * power;
      haze.material.opacity = cameraInside ? 0 : 0.16 * power;
    },
  };
}
