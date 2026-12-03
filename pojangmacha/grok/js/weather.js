import * as THREE from "three";
import { RAIN, STEAM } from "./config.js";
import { rainDrop } from "./rain-field.js";
import { steamPuff } from "./steam-field.js";
import { softDiscTexture } from "./soft-texture.js";

export function createWeather(scene) {
  const rain = createRain();
  const steam = createSteam();
  scene.add(rain.mesh, steam.points);
  return {
    rain: rain.mesh,
    steam: steam.points,
    update(time, camera, origins) {
      rain.update(time, camera);
      steam.update(time, origins);
    },
  };
}

function createRain() {
  const count = RAIN.count;
  const positions = new Float32Array(count * 18);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const material = new THREE.MeshBasicMaterial({
    color: 0xb7c6d4,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  mesh.name = "Rain";
  const right = new THREE.Vector3();
  const forward = new THREE.Vector3();

  function update(time, camera) {
    camera.getWorldDirection(forward);
    right.set(-forward.z, 0, forward.x);
    if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
    right.normalize();
    const array = geometry.attributes.position.array;
    for (let i = 0; i < count; i += 1) {
      const drop = rainDrop(i, time);
      const half = streakHalfWidth(drop, camera);
      writeStreak(array, i * 18, drop, right, half);
    }
    geometry.attributes.position.needsUpdate = true;
  }

  return { mesh, update };
}

function streakHalfWidth(drop, camera) {
  const dist = Math.hypot(drop.x - camera.position.x, drop.y - camera.position.y, drop.z - camera.position.z);
  if (dist < 0.7) return 0;
  return Math.min(RAIN.width * 0.5, dist * 0.0011);
}

function writeStreak(array, offset, drop, right, half) {
  const hide = drop.hidden || half === 0;
  const y1 = hide ? -10 : drop.y - drop.length;
  const y0 = hide ? -10 : drop.y;
  const x0 = drop.x - right.x * half;
  const z0 = drop.z - right.z * half;
  const x1 = drop.x + right.x * half;
  const z1 = drop.z + right.z * half;
  const quad = [x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y0, z0, x1, y1, z1, x0, y1, z0];
  array.set(quad, offset);
}

function createSteam() {
  const count = STEAM.perPot * 3;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aAlpha", new THREE.BufferAttribute(alphas, 1));
  const texture = new THREE.CanvasTexture(softDiscTexture());
  const material = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: texture } },
    vertexShader: `
      attribute float aSize;
      attribute float aAlpha;
      varying float vAlpha;
      void main() {
        vAlpha = aAlpha;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * (240.0 / max(0.2, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform sampler2D uMap;
      varying float vAlpha;
      void main() {
        vec4 tex = texture2D(uMap, gl_PointCoord);
        if (tex.a < 0.02) discard;
        gl_FragColor = vec4(0.95, 0.93, 0.9, tex.a * vAlpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = 4;
  points.name = "Steam";

  function update(time, origins) {
    for (let e = 0; e < origins.length; e += 1) {
      for (let i = 0; i < STEAM.perPot; i += 1) {
        const puff = steamPuff(e, i, time, origins[e]);
        const slot = e * STEAM.perPot + i;
        positions[slot * 3] = puff.x;
        positions[slot * 3 + 1] = puff.y;
        positions[slot * 3 + 2] = puff.z;
        sizes[slot] = puff.size;
        alphas[slot] = puff.alpha;
      }
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.aSize.needsUpdate = true;
    geometry.attributes.aAlpha.needsUpdate = true;
  }

  return { points, update };
}
