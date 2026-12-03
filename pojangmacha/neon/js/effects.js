/**
 * Deterministic seeded atmospheric effects (pure functions of time t in seconds):
 * - Falling rain streaks catching warm tent & cool alley light
 * - Expanding concentric puddle raindrop ripples
 * - Rising volumetric-style steam wisps from the oden broth pot & tteokbokki pan
 * - Subtle incandescent bulb filament flicker
 */

import * as THREE from 'three';
import { createSeededRng } from './assets.js';

function posMod(v, m) {
  return ((v % m) + m) % m;
}

/** Procedural soft multi-lobe steam puff texture */
function createSteamTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createSeededRng(7711);

  ctx.clearRect(0, 0, size, size);

  // Soft layered puffs so wisps look organic, never harsh circles
  for (let i = 0; i < 9; i++) {
    const cx = size * (0.5 + (rng() - 0.5) * 0.28);
    const cy = size * (0.5 + (rng() - 0.5) * 0.28);
    const r = size * (0.24 + rng() * 0.22);
    const g = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r);
    g.addColorStop(0.0, 'rgba(255, 240, 218, 0.34)');
    g.addColorStop(0.45, 'rgba(255, 224, 192, 0.16)');
    g.addColorStop(1.0, 'rgba(255, 215, 180, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Build deterministic falling rain streaks using a LineSegments buffer updated purely from t */
function createRainSystem(scene) {
  const count = 1650;
  const rng = createSeededRng(20261203);
  const heightSpan = 7.6;

  const drops = new Array(count);
  const positions = new Float32Array(count * 2 * 3);
  const colors = new Float32Array(count * 2 * 3);

  for (let i = 0; i < count; i++) {
    // Keep rain outside the covered tent roof footprint (x in [-1.72, 1.72], z in [-2.25, 0.92])
    let x, z;
    for (let attempt = 0; attempt < 8; attempt++) {
      x = (rng() - 0.5) * 4.5;
      z = -0.4 + rng() * 12.6;
      const underTent = Math.abs(x) < 1.72 && z < 0.92;
      if (!underTent) break;
    }

    const y0 = rng() * heightSpan;
    const speed = 7.4 + rng() * 3.8;
    const len = 0.22 + rng() * 0.26;
    const slantX = -0.055 - rng() * 0.025;
    const slantZ = 0.02 * (rng() - 0.5);

    // Warm golden tint near the glowing tent front, cool silver-blue further down the alley
    const distToTent = Math.hypot(x * 0.7, Math.max(0, z - 0.85));
    const warmFactor = Math.exp(-distToTent * 0.38);

    const r = THREE.MathUtils.lerp(0.55, 1.0, warmFactor);
    const g = THREE.MathUtils.lerp(0.68, 0.80, warmFactor);
    const b = THREE.MathUtils.lerp(0.86, 0.56, warmFactor);
    const bright = 0.52 + rng() * 0.42;

    drops[i] = { x, y0, z, speed, len, slantX, slantZ };

    // Top vertex (fainter tail)
    const ci = i * 6;
    colors[ci + 0] = r * bright * 0.35;
    colors[ci + 1] = g * bright * 0.35;
    colors[ci + 2] = b * bright * 0.35;
    // Bottom vertex (brighter head)
    colors[ci + 3] = r * bright;
    colors[ci + 4] = g * bright;
    colors[ci + 5] = b * bright;
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mat = new THREE.LineBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const lines = new THREE.LineSegments(geom, mat);
  lines.frustumCulled = false;
  lines.name = 'Rain_Streaks';
  scene.add(lines);

  return function updateRain(t) {
    const pos = geom.attributes.position.array;
    for (let i = 0; i < count; i++) {
      const d = drops[i];
      const y = posMod(d.y0 - d.speed * t, heightSpan);
      const x = d.x + d.slantX * (heightSpan - y) * 0.14;
      const z = d.z + d.slantZ * (heightSpan - y) * 0.14;

      const idx = i * 6;
      // Head
      pos[idx + 0] = x;
      pos[idx + 1] = y;
      pos[idx + 2] = z;
      // Tail
      pos[idx + 3] = x - d.slantX * d.len * 1.4;
      pos[idx + 4] = y + d.len;
      pos[idx + 5] = z - d.slantZ * d.len;
    }
    geom.attributes.position.needsUpdate = true;
  };
}

/** Expanding deterministic raindrop ripple rings across the 4 puddles */
function createPuddleRipples(scene) {
  const rng = createSeededRng(5519);
  const puddleCenters = [
    { cx: 0.24, cz: 2.38, rx: 0.92, rz: 0.78, count: 14 },
    { cx: -0.52, cz: 4.75, rx: 0.80, rz: 0.95, count: 10 },
    { cx: 0.58, cz: 6.55, rx: 0.72, rz: 0.86, count: 8 },
    { cx: -0.10, cz: 8.75, rx: 0.90, rz: 0.98, count: 8 },
  ];

  const ringGeom = new THREE.RingGeometry(0.93, 1.0, 32);
  ringGeom.rotateX(-Math.PI / 2);

  const ripples = [];
  const group = new THREE.Group();
  group.name = 'Puddle_Ripples';
  scene.add(group);

  for (const p of puddleCenters) {
    for (let i = 0; i < p.count; i++) {
      const angle = rng() * Math.PI * 2;
      const rad = Math.sqrt(rng()) * 0.78;
      const x = p.cx + Math.cos(angle) * p.rx * rad;
      const z = p.cz + Math.sin(angle) * p.rz * rad;

      const mat = new THREE.MeshBasicMaterial({
        color: z < 3.6 ? 0xffb878 : 0x8db8e0,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });

      const mesh = new THREE.Mesh(ringGeom, mat);
      mesh.position.set(x, 0.015, z);
      group.add(mesh);

      ripples.push({
        mesh,
        mat,
        period: 0.75 + rng() * 0.85,
        phase: rng() * 5.0,
        maxRadius: 0.06 + rng() * 0.10,
        peakOpacity: z < 3.6 ? 0.24 : 0.16,
      });
    }
  }

  return function updateRipples(t) {
    for (let i = 0; i < ripples.length; i++) {
      const r = ripples[i];
      const life = posMod(t + r.phase, r.period) / r.period;
      const radius = 0.012 + r.maxRadius * Math.pow(life, 0.72);
      r.mesh.scale.set(radius, 1, radius);
      r.mat.opacity = Math.sin(life * Math.PI) * (1.0 - life * 0.55) * r.peakOpacity;
    }
  };
}

/** Deterministic rising steam wisps from the oden broth vat and tteokbokki pan */
function createSteamSystem(scene) {
  const rng = createSeededRng(8842);
  const steamTex = createSteamTexture();
  const group = new THREE.Group();
  group.name = 'Counter_Steam';
  scene.add(group);

  const sources = [
    // Oden broth vat (strong, steady steam column)
    { x: -0.36, y: 1.04, z: -0.30, spreadX: 0.16, spreadZ: 0.11, count: 28, rise: 0.72, baseScale: 0.22 },
    // Tteokbokki griddle pan (warm bubbling steam)
    { x: 0.36, y: 0.99, z: -0.32, spreadX: 0.18, spreadZ: 0.12, count: 22, rise: 0.62, baseScale: 0.20 },
  ];

  const wisps = [];
  for (const src of sources) {
    for (let i = 0; i < src.count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: steamTex,
        color: new THREE.Color(0xffdfba),
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      group.add(sprite);

      wisps.push({
        sprite,
        mat,
        ox: src.x + (rng() - 0.5) * 2 * src.spreadX,
        oy: src.y,
        oz: src.z + (rng() - 0.5) * 2 * src.spreadZ,
        rise: src.rise * (0.85 + rng() * 0.35),
        speed: 0.24 + rng() * 0.16,
        phase: rng(),
        curlAmpX: 0.035 + rng() * 0.045,
        curlAmpZ: 0.025 + rng() * 0.035,
        curlFreq: 2.2 + rng() * 2.0,
        baseScale: src.baseScale * (0.8 + rng() * 0.45),
        rotDir: rng() > 0.5 ? 1 : -1,
        rotPhase: rng() * Math.PI * 2,
      });
    }
  }

  return function updateSteam(t) {
    for (let i = 0; i < wisps.length; i++) {
      const w = wisps[i];
      const life = posMod(t * w.speed + w.phase, 1.0);
      const y = w.oy + life * w.rise;
      const sway = Math.sin(life * w.curlFreq + t * 0.9 + w.rotPhase);
      const swayZ = Math.cos(life * w.curlFreq * 0.8 + t * 0.7 + w.rotPhase);

      w.sprite.position.set(
        w.ox + sway * w.curlAmpX * (0.3 + life),
        y,
        w.oz + swayZ * w.curlAmpZ * (0.3 + life) + life * 0.04
      );

      const scale = w.baseScale * (0.55 + life * 1.45);
      w.sprite.scale.set(scale, scale * 1.15, 1);
      w.mat.rotation = w.rotPhase + w.rotDir * life * 0.7;

      // Smooth fade-in and gentle dissipation
      const fadeIn = Math.min(1.0, life * 4.5);
      const fadeOut = Math.pow(1.0 - life, 1.25);
      w.mat.opacity = fadeIn * fadeOut * 0.62;
    }
  };
}

/** Deterministic subtle incandescent flicker multiplier around 1.0 */
export function computeBulbFlicker(t) {
  return (
    1.0 +
    0.028 * Math.sin(t * 7.3) * Math.sin(t * 19.1) +
    0.018 * Math.sin(t * 3.1 + 1.4) +
    0.012 * Math.cos(t * 13.7)
  );
}

/** Initialize all deterministic atmospheric effects and return a single update(t) function */
export function createEffects(scene, assetHandles, lights) {
  const updateRain = createRainSystem(scene);
  const updateRipples = createPuddleRipples(scene);
  const updateSteam = createSteamSystem(scene);

  return function updateEffects(t) {
    updateRain(t);
    updateRipples(t);
    updateSteam(t);

    // Update puddle reflector ripple shader time
    for (const refl of assetHandles.puddleReflectors) {
      if (refl.material?.uniforms?.uTime) {
        refl.material.uniforms.uTime.value = t;
      }
    }

    // Subtle deterministic filament flicker on tent interior light & glowing orange tarp
    const flicker = computeBulbFlicker(t);
    if (lights.bulbLight) {
      lights.bulbLight.intensity = lights.bulbBaseIntensity * flicker;
    }
    if (lights.tentSpillLight) {
      lights.tentSpillLight.intensity = lights.spillBaseIntensity * (0.96 + 0.04 * flicker);
    }
    for (const mat of assetHandles.tarpMaterials) {
      const base = mat.name === 'Mat_Tarp_Orange' ? 0.82 : 0.34;
      mat.emissiveIntensity = base * (0.94 + 0.06 * flicker);
    }
  };
}
