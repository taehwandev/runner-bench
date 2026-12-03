// Re-dresses the Blender-exported materials by name with procedural
// textures and a few shader patches (wet walls, puddle-aware ground,
// glowing tarp).
import * as THREE from 'three';
import { COLORS } from './config.js';
import * as T from './textures.js';

const GLSL_NOISE = /* glsl */ `
float pjHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pjNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(pjHash(i), pjHash(i + vec2(1, 0)), u.x), mix(pjHash(i + vec2(0, 1)), pjHash(i + vec2(1, 1)), u.x), u.y);
}
float pjFbm(vec2 p) { return 0.5 * pjNoise(p) + 0.3 * pjNoise(p * 2.1 + 3.1) + 0.2 * pjNoise(p * 4.3 + 7.7); }
`;

// Adds vPjWorld (world position) to a built-in material and lets callers
// splice GLSL after the map / roughness chunks.
function patch(material, { uniforms = {}, afterMap = '', afterRoughness = '', afterEmissive = '', key }) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vPjWorld;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvPjWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    const decl = Object.keys(uniforms)
      .map((k) => `uniform ${glslType(uniforms[k].value)} ${k};`)
      .join('\n');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vPjWorld;\n${decl}\n${GLSL_NOISE}`)
      .replace('#include <map_fragment>', `#include <map_fragment>\n${afterMap}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${afterRoughness}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${afterEmissive}`);
  };
  material.customProgramCacheKey = () => key;
  return material;
}

function glslType(v) {
  if (v && v.isTexture) return 'sampler2D';
  if (v && v.isVector3) return 'vec3';
  if (v && v.isColor) return 'vec3';
  if (v && v.isVector4) return 'vec4';
  return 'float';
}

// Walls: grime, rain streaks running down, darker and glossier near the wet ground.
const WET_WALL = {
  afterMap: /* glsl */ `
    float pjGrime = pjFbm(vec2(vPjWorld.x + vPjWorld.z, vPjWorld.y) * 0.6);
    float pjStreak = smoothstep(0.55, 0.95, pjNoise(vec2((vPjWorld.x + vPjWorld.z) * 9.0, vPjWorld.y * 0.35)));
    float pjWet = 1.0 - smoothstep(0.0, 1.1, vPjWorld.y);
    diffuseColor.rgb *= (0.7 + 0.45 * pjGrime) * (1.0 - 0.25 * pjStreak) * mix(1.0, 0.5, pjWet);
  `,
  afterRoughness: /* glsl */ `
    roughnessFactor = mix(roughnessFactor, 0.3, max(pjWet * 0.85, pjStreak * 0.5));
  `,
};

function wall(params, key) {
  return patch(new THREE.MeshStandardMaterial({ envMapIntensity: 0.15, ...params }), { ...WET_WALL, key });
}

export function createMaterialLibrary({ puddleMask, bulbUniforms }) {
  const tex = {
    asphalt: T.asphalt(),
    brick: T.brick(false),
    brickDark: T.brick(true),
    plaster: T.plaster([150, 140, 122]),
    plasterGreen: T.plaster([92, 120, 106]),
    curb: T.plaster([110, 108, 104]),
    tile: T.tile(),
    tarp: T.tarp(),
    valance: T.valance(),
    winWarm: T.windowInterior(true),
    winCool: T.windowInterior(false),
    noraebang: T.sign('노래방', { bg: '#c4157a', fg: '#fff6fb', glow: '#ff6ac0', vertical: true }),
    hof: T.sign('호프', { bg: '#0b6f86', fg: '#f4ffff', glow: '#7af0ff', vertical: false }),
    menu: T.menuBoard(),
    droplets: T.dropletNormals(),
  };
  const dropletsFine = tex.droplets.clone();
  dropletsFine.repeat.set(2.5, 2.5);
  dropletsFine.needsUpdate = true;
  const ground = tex.asphalt.clone();
  ground.repeat.set(3.6 / 1.6, 35.4 / 1.6);
  ground.needsUpdate = true;

  const P = T.PUDDLE_MAP;
  const groundMat = patch(
    new THREE.MeshStandardMaterial({ map: ground, roughness: 0.5, metalness: 0.0, color: 0x707070, envMapIntensity: 0.1 }),
    {
      key: 'pj-ground',
      uniforms: { uPuddle: { value: puddleMask }, uPuddleRect: { value: new THREE.Vector4(P.x0, P.z0, P.w, P.d) } },
      afterMap: /* glsl */ `
        vec2 pjUv = vec2((vPjWorld.x - uPuddleRect.x) / uPuddleRect.z, (vPjWorld.z - uPuddleRect.y) / uPuddleRect.w);
        float pjWater = texture2D(uPuddle, pjUv).r;
        float pjDamp = 0.6 + 0.4 * pjFbm(vPjWorld.xz * 1.7);
        diffuseColor.rgb *= mix(pjDamp, 0.18, pjWater);
      `,
      afterRoughness: /* glsl */ `
        roughnessFactor = mix(0.34 + 0.3 * pjFbm(vPjWorld.xz * 3.0), 0.03, pjWater);
      `,
    },
  );

  const tarpGlow = (map, key) =>
    patch(
      new THREE.MeshStandardMaterial({
        map,
        color: 0xffffff,
        emissive: new THREE.Color(1.0, 0.7, 0.45),
        emissiveMap: map,
        emissiveIntensity: 1.0,
        roughness: 0.8,
        side: THREE.DoubleSide,
        shadowSide: THREE.DoubleSide,
      }),
      {
        key,
        uniforms: bulbUniforms,
        afterEmissive: /* glsl */ `
          float pjD = distance(vPjWorld, uBulbPos);
          float pjFall = 0.2 + 2.2 * exp(-pjD * pjD * 0.9);
          totalEmissiveRadiance *= pjFall * uBulbPower * uTarpGlow;
        `,
      },
    );

  const std = (o) => new THREE.MeshStandardMaterial(o);
  const hdr = (rgb, k) => new THREE.Color(...rgb).multiplyScalar(k);

  const lib = {
    ground: groundMat,
    curb: wall({ map: tex.curb, roughness: 0.85 }, 'pj-curb'),
    brick: wall({ map: tex.brick.map, bumpMap: tex.brick.bump, bumpScale: 2.5, roughness: 0.85 }, 'pj-brick'),
    brick_dark: wall({ map: tex.brickDark.map, bumpMap: tex.brickDark.bump, bumpScale: 2.5, roughness: 0.85 }, 'pj-brick'),
    plaster: wall({ map: tex.plaster, roughness: 0.9 }, 'pj-plaster'),
    plaster_green: wall({ map: tex.plasterGreen, roughness: 0.9 }, 'pj-plaster'),
    tile: wall({ map: tex.tile, roughness: 0.35 }, 'pj-tile'),
    concrete_pole: wall({ map: tex.curb, roughness: 0.8 }, 'pj-pole'),
    trim: std({ color: 0x1b1b1d, roughness: 0.6 }),
    glass_dark: std({ color: 0x050608, roughness: 0.04, metalness: 0.3 }),
    win_warm: std({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex.winWarm, emissiveIntensity: 1.4, roughness: 0.1 }),
    win_cool: std({ color: 0x000000, emissive: 0xffffff, emissiveMap: tex.winCool, emissiveIntensity: 1.0, roughness: 0.1 }),
    lamp_cool: new THREE.MeshBasicMaterial({ color: hdr(COLORS.lampCool, 4) }),
    lamp_warm: new THREE.MeshBasicMaterial({ color: hdr(COLORS.lampWarm, 9) }),
    sign_noraebang: new THREE.MeshBasicMaterial({ map: tex.noraebang, color: new THREE.Color(2.6, 2.6, 2.6) }),
    sign_hof: new THREE.MeshBasicMaterial({ map: tex.hof, color: new THREE.Color(2.2, 2.2, 2.2) }),
    tarp: tarpGlow(tex.tarp, 'pj-tarp'),
    tarp_valance: tarpGlow(tex.valance, 'pj-tarp'),
    vinyl: new THREE.MeshPhysicalMaterial({
      color: 0xe8f0f0,
      roughness: 0.06,
      transparent: true,
      opacity: 0.05,
      envMapIntensity: 0.3,
      normalMap: tex.droplets,
      normalScale: new THREE.Vector2(1.2, 1.2),
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    vinyl_window: new THREE.MeshStandardMaterial({
      color: 0x3a3530,
      emissive: new THREE.Color(...COLORS.tarpGlow),
      emissiveIntensity: 0.08,
      roughness: 0.12,
      envMapIntensity: 1.2,
      transparent: true,
      opacity: 0.5,
      normalMap: dropletsFine,
      normalScale: new THREE.Vector2(0.6, 0.6),
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
    bulb_glass: new THREE.MeshBasicMaterial({ color: hdr(COLORS.bulb, 10) }),
    bottle_green: new THREE.MeshPhysicalMaterial({
      color: 0x2e8a48,
      roughness: 0.05,
      transparent: true,
      opacity: 0.55,
      clearcoat: 1,
    }),
    glass_clear: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, transparent: true, opacity: 0.25 }),
    sauce: new THREE.MeshPhysicalMaterial({ color: 0x8a1004, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08, emissive: 0x200000 }),
    broth: new THREE.MeshPhysicalMaterial({ color: 0x5b3a12, roughness: 0.05, clearcoat: 1 }),
    metal_dark: std({ color: 0x141518, roughness: 0.5, metalness: 0.6, envMapIntensity: 0.15 }),
    menu: std({ map: tex.menu, roughness: 0.6, color: 0x9a9286 }),
    ricecake: new THREE.MeshPhysicalMaterial({ color: 0xd8613c, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.15 }),
    fishcake: std({ color: 0xc08a4e, roughness: 0.5 }),
    counter_steel: std({ color: 0x8a8c90, roughness: 0.38, metalness: 1, envMapIntensity: 0.55 }),
  };
  tex.valance.flipY = false;
  tex.menu.flipY = false;
  tex.noraebang.flipY = false;
  tex.hof.flipY = false;
  return lib;
}

const NO_SHADOW_CAST = new Set(['vinyl', 'vinyl_window', 'bulb_glass', 'glass_clear', 'win_warm', 'win_cool', 'lamp_cool', 'lamp_warm', 'ground', 'curb']);

// Swap materials on a loaded glTF scene; tune the remaining exported ones.
export function dressScene(root, lib, { inTent }) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const name = o.material.name;
    const replacement = lib[name];
    if (replacement) {
      o.material = replacement;
    } else {
      o.material.envMapIntensity = inTent ? 0.9 : 0.12;
      if (/stool_/.test(name)) o.material.roughness = 0.3;
      if (/steel|counter|frame|table_top|lpg/.test(name)) o.material.envMapIntensity = 1.3;
    }
    o.castShadow = inTent && !NO_SHADOW_CAST.has(name);
    o.receiveShadow = !/bulb_glass|lamp_|sign_/.test(name);
    if (name === 'vinyl' || name === 'vinyl_window' || name === 'bottle_green' || name === 'glass_clear') o.renderOrder = 2;
  });
}
