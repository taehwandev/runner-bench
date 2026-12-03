/**
 * GLB asset loader, procedural wet/tarp/wall/asphalt material enhancement,
 * and planar puddle reflector integration.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

/** Seeded PRNG (mulberry32) for deterministic procedural textures */
export function createSeededRng(seed) {
  let s = seed >>> 0;
  return function () {
    s |= 0;
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Generate deterministic dark wet-asphalt albedo + roughness textures */
function createWetAsphaltTextures() {
  const size = 256;
  const rng = createSeededRng(4207);

  // Albedo canvas (dark charcoal asphalt with damp streaks)
  const colCanvas = document.createElement('canvas');
  colCanvas.width = size;
  colCanvas.height = size;
  const cctx = colCanvas.getContext('2d');
  cctx.fillStyle = '#15171d';
  cctx.fillRect(0, 0, size, size);

  // Roughness canvas (darker = glossier wet streaks)
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d');
  rctx.fillStyle = '#626262';
  rctx.fillRect(0, 0, size, size);

  // Damp glossy patches & wheel/drainage tracks
  for (let i = 0; i < 48; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const r = 14 + rng() * 48;
    const v = Math.floor(14 + rng() * 28);
    const rg = rctx.createRadialGradient(x, y, 2, x, y, r);
    rg.addColorStop(0, `rgba(${v},${v},${v},0.75)`);
    rg.addColorStop(1, 'rgba(98,98,98,0)');
    rctx.fillStyle = rg;
    rctx.beginPath();
    rctx.arc(x, y, r, 0, Math.PI * 2);
    rctx.fill();

    const cg = cctx.createRadialGradient(x, y, 2, x, y, r);
    cg.addColorStop(0, 'rgba(8,10,14,0.45)');
    cg.addColorStop(1, 'rgba(21,23,29,0)');
    cctx.fillStyle = cg;
    cctx.beginPath();
    cctx.arc(x, y, r, 0, Math.PI * 2);
    cctx.fill();
  }

  // Fine asphalt mineral aggregate
  for (let i = 0; i < 2400; i++) {
    const x = Math.floor(rng() * size);
    const y = Math.floor(rng() * size);
    const v = Math.floor(18 + rng() * 34);
    cctx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.42)`;
    cctx.fillRect(x, y, 2, 2);
    const rv = Math.floor(40 + rng() * 110);
    rctx.fillStyle = `rgba(${rv},${rv},${rv},0.28)`;
    rctx.fillRect(x, y, 2, 2);
  }

  const colorTex = new THREE.CanvasTexture(colCanvas);
  colorTex.colorSpace = THREE.SRGBColorSpace;
  colorTex.wrapS = THREE.RepeatWrapping;
  colorTex.wrapT = THREE.RepeatWrapping;
  colorTex.repeat.set(3, 10);

  const roughTex = new THREE.CanvasTexture(roughCanvas);
  roughTex.wrapS = THREE.RepeatWrapping;
  roughTex.wrapT = THREE.RepeatWrapping;
  roughTex.repeat.set(3, 10);

  return { colorTex, roughTex };
}

/** Generate subtle wet dark brick/concrete alley wall texture */
function createWallTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createSeededRng(3319);

  ctx.fillStyle = '#242228';
  ctx.fillRect(0, 0, size, size);

  // Subtle horizontal brick/block courses
  const rowH = 16;
  for (let row = 0; row < size / rowH; row++) {
    const y = row * rowH;
    const offset = (row % 2) * 20;
    for (let x = -20; x < size; x += 40) {
      const shade = Math.floor(28 + rng() * 20);
      ctx.fillStyle = `rgb(${shade + 4},${shade},${shade + 2})`;
      ctx.fillRect(x + offset + 1, y + 1, 38, rowH - 2);
    }
  }

  // Vertical rain-water grime streaks
  for (let i = 0; i < 45; i++) {
    const x = rng() * size;
    const w = 2 + rng() * 6;
    const h = 40 + rng() * 180;
    ctx.fillStyle = 'rgba(8, 10, 14, 0.25)';
    ctx.fillRect(x, rng() * (size - h), w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  return tex;
}

/** Generate woven orange vinyl tarp texture with rich internal glow gradient & seams */
function createOrangeTarpTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const rng = createSeededRng(9101);

  // Deep burnt-orange base with warmer amber center glow
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.45, 18, size * 0.5, size * 0.5, size * 0.72);
  grad.addColorStop(0.0, '#ff8630');
  grad.addColorStop(0.45, '#e84d10');
  grad.addColorStop(1.0, '#9c2606');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Woven tarpaulin grid
  ctx.strokeStyle = 'rgba(255, 195, 120, 0.07)';
  ctx.lineWidth = 1;
  for (let i = 0; i < size; i += 4) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Stitched seam bands & subtle rain-streak darkening
  ctx.fillStyle = 'rgba(72, 14, 2, 0.24)';
  ctx.fillRect(0, size * 0.5 - 2, size, 4);
  for (let i = 0; i < 70; i++) {
    const x = rng() * size;
    const h = 30 + rng() * 140;
    const y = rng() * (size - h);
    ctx.fillStyle = rng() > 0.55 ? 'rgba(255,205,130,0.06)' : 'rgba(65,12,0,0.12)';
    ctx.fillRect(x, y, 2 + rng() * 3, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 1);
  return tex;
}

/** Custom ripple-distorted planar puddle reflector shader with organic feathered edge */
const PuddleReflectorShader = {
  uniforms: {
    color: { value: null },
    tDiffuse: { value: null },
    textureMatrix: { value: null },
    uTime: { value: 0.0 },
  },
  vertexShader: /* glsl */ `
    uniform mat4 textureMatrix;
    varying vec4 vUv;
    varying vec3 vWorldPos;
    varying vec2 vLocalPos;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0);
      vLocalPos = position.xy;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec3 color;
    uniform sampler2D tDiffuse;
    uniform float uTime;
    varying vec4 vUv;
    varying vec3 vWorldPos;
    varying vec2 vLocalPos;

    void main() {
      vec4 projUv = vUv;

      // Deterministic multi-frequency raindrop ripple perturbation
      float w1 = sin(vWorldPos.x * 16.0 + uTime * 3.0) * cos(vWorldPos.z * 14.0 - uTime * 2.4);
      float w2 = sin((vWorldPos.x * 24.0 - vWorldPos.z * 22.0) + uTime * 4.2);
      float w3 = cos(length(vWorldPos.xz - vec2(0.32, 2.35)) * 20.0 - uTime * 4.8);
      float ripple = (w1 * 0.45 + w2 * 0.30 + w3 * 0.25) * 0.0052;

      projUv.x += ripple * projUv.w;
      projUv.y += ripple * 0.75 * projUv.w;

      vec3 refl = texture2DProj(tDiffuse, projUv).rgb;

      // Grazing Fresnel boost for realistic wet mirror sheen
      vec3 viewDir = normalize(cameraPosition - vWorldPos);
      float fresnel = pow(1.0 - max(dot(viewDir, vec3(0.0, 1.0, 0.0)), 0.0), 2.2);
      float reflStrength = mix(0.62, 0.96, fresnel);

      vec3 waterBase = vec3(0.014, 0.018, 0.026);
      vec3 wetTint = mix(waterBase, refl * color * 1.18, reflStrength);

      // Soft radial feather at the puddle perimeter (unit disk radius = 1.0)
      float edgeDist = length(vLocalPos);
      float edgeAlpha = smoothstep(1.0, 0.72, edgeDist);

      // Subtle alley fog blend
      float dist = length(cameraPosition - vWorldPos);
      float fogFactor = 1.0 - exp(-0.0022 * dist * dist);
      vec3 finalCol = mix(wetTint, vec3(0.024, 0.036, 0.065), clamp(fogFactor, 0.0, 0.75));

      gl_FragColor = vec4(finalCol, edgeAlpha * 0.94);
    }
  `,
};

/** Create an organic multi-lobed puddle shape in local XY (radius ~ 1.0) for planar Reflector */
function createOrganicPuddleGeometry(rx, rz, seedPhase) {
  const segs = 36;
  const positions = [0, 0, 0];
  const indices = [];

  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const wobble =
      1.0 +
      0.16 * Math.sin(2.0 * a + seedPhase) +
      0.11 * Math.cos(3.0 * a - seedPhase * 1.3) +
      0.06 * Math.sin(5.0 * a + seedPhase * 0.7);
    positions.push(Math.cos(a) * wobble, Math.sin(a) * wobble, 0);
  }
  for (let i = 0; i < segs; i++) {
    const next = 1 + ((i + 1) % segs);
    indices.push(0, 1 + i, next);
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return { geom, scaleX: rx, scaleY: rz };
}

/**
 * Load alley.glb, tent.glb, and props.glb, enhance materials,
 * and mount live planar puddle reflectors along the alley floor.
 */
export async function loadSceneAssets(scene) {
  const loader = new GLTFLoader();
  const { colorTex: asphaltColorTex, roughTex: asphaltRoughTex } = createWetAsphaltTextures();
  const wallTex = createWallTexture();
  const tarpTex = createOrangeTarpTexture();

  const handles = {
    tarpMaterials: [],
    bulbMaterials: [],
    lanternMaterials: [],
    puddleReflectors: [],
  };

  async function loadOne(url) {
    return new Promise((resolve, reject) => {
      loader.load(url, resolve, undefined, reject);
    });
  }

  const [alleyGltf, tentGltf, propsGltf] = await Promise.all([
    loadOne('./assets/alley.glb'),
    loadOne('./assets/tent.glb'),
    loadOne('./assets/props.glb'),
  ]);

  const roots = [alleyGltf.scene, tentGltf.scene, propsGltf.scene];

  for (const root of roots) {
    root.traverse((obj) => {
      if (!obj.isMesh) return;

      const mat = obj.material;
      const matName = mat?.name || '';

      // Hide static Blender puddle placeholders; we replace them with live planar Reflectors
      if (obj.name.startsWith('Puddle_') || matName === 'Mat_Puddle_Water') {
        obj.visible = false;
        return;
      }

      obj.castShadow = true;
      obj.receiveShadow = true;

      if (matName === 'Mat_Alley_Asphalt') {
        // Ensure world-planar UVs exist on Blender-exported box geometry
        const pos = obj.geometry.attributes.position;
        if (pos) {
          const uvs = new Float32Array(pos.count * 2);
          for (let i = 0; i < pos.count; i++) {
            uvs[i * 2] = pos.getX(i) * 0.42;
            uvs[i * 2 + 1] = pos.getZ(i) * 0.42;
          }
          obj.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        }
        mat.map = asphaltColorTex;
        mat.roughnessMap = asphaltRoughTex;
        mat.bumpMap = asphaltRoughTex;
        mat.bumpScale = 0.025;
        mat.color = new THREE.Color(0x282b33);
        mat.roughness = 0.56;
        mat.metalness = 0.04;
        mat.clearcoat = 0.18;
        mat.clearcoatRoughness = 0.35;
        mat.envMapIntensity = 0.42;
        obj.castShadow = false;
      } else if (matName === 'Mat_Wall_Brick' || matName === 'Mat_Wall_Concrete') {
        const pos = obj.geometry.attributes.position;
        if (pos) {
          const uvs = new Float32Array(pos.count * 2);
          for (let i = 0; i < pos.count; i++) {
            uvs[i * 2] = (pos.getZ(i) + pos.getX(i)) * 0.35;
            uvs[i * 2 + 1] = pos.getY(i) * 0.35;
          }
          obj.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        }
        mat.map = wallTex;
        mat.bumpMap = wallTex;
        mat.bumpScale = 0.020;
        mat.color = new THREE.Color(0x7c828f);
        mat.roughness = 0.65;
        mat.envMapIntensity = 0.48;
      } else if (matName === 'Mat_Window_Cool') {
        mat.color = new THREE.Color(0x1f3652);
        mat.emissive = new THREE.Color(0x2d5b8a);
        mat.emissiveIntensity = 0.55;
      } else if (matName === 'Mat_Tarp_Orange') {
        const pos = obj.geometry.attributes.position;
        if (pos) {
          const uvs = new Float32Array(pos.count * 2);
          for (let i = 0; i < pos.count; i++) {
            uvs[i * 2] = (pos.getX(i) + 1.8) / 3.6;
            uvs[i * 2 + 1] = (pos.getY(i) + (pos.getZ(i) + 2.2) * 0.25) / 3.2;
          }
          obj.geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
        }
        mat.map = tarpTex;
        mat.emissiveMap = tarpTex;
        mat.color = new THREE.Color(0xff8424);
        mat.emissive = new THREE.Color(0xff6b14);
        mat.emissiveIntensity = 0.82;
        mat.roughness = 0.42;
        mat.side = THREE.DoubleSide;
        handles.tarpMaterials.push(mat);
      } else if (matName === 'Mat_Tarp_Trim') {
        mat.color = new THREE.Color(0xd95012);
        mat.emissive = new THREE.Color(0xc9420a);
        mat.emissiveIntensity = 0.34;
        mat.side = THREE.DoubleSide;
        handles.tarpMaterials.push(mat);
      } else if (matName === 'Mat_Tarp_ClearVinyl') {
        mat.transparent = true;
        mat.opacity = 0.22;
        mat.roughness = 0.14;
        mat.depthWrite = false;
        mat.side = THREE.DoubleSide;
        obj.castShadow = false;
      } else if (matName === 'Mat_Bulb_Emissive') {
        mat.emissive = new THREE.Color(0xffd284);
        mat.emissiveIntensity = 3.8;
        handles.bulbMaterials.push(mat);
        obj.castShadow = false;
      } else if (matName === 'Mat_Lantern_Glow') {
        mat.emissive = new THREE.Color(0xff7228);
        mat.emissiveIntensity = 2.4;
        handles.lanternMaterials.push(mat);
      } else if (matName === 'Mat_Neon_Cyan') {
        mat.emissive = new THREE.Color(0x28d4ff);
        mat.emissiveIntensity = 3.2;
      } else if (matName === 'Mat_Neon_Red') {
        mat.emissive = new THREE.Color(0xff3828);
        mat.emissiveIntensity = 2.8;
      } else if (matName === 'Mat_Shot_Glass') {
        mat.transparent = true;
        mat.opacity = 0.44;
        mat.roughness = 0.06;
        mat.envMapIntensity = 1.6;
      } else if (matName === 'Mat_Counter_Steel' || matName === 'Mat_Steel_Pot') {
        mat.envMapIntensity = 1.35;
      } else if (matName === 'Mat_Stool_Red' || matName === 'Mat_Stool_Blue') {
        mat.roughness = 0.24;
        mat.envMapIntensity = 1.15;
      }
    });

    scene.add(root);
  }

  // Live planar reflectors matching the 4 puddle locations from build_alley.py
  const puddleSpecs = [
    { name: 'Puddle_TentFront', cx: 0.24, cz: 2.38, rx: 1.25, rz: 1.05, phase: 0.4 },
    { name: 'Puddle_MidLeft', cx: -0.52, cz: 4.75, rx: 1.08, rz: 1.28, phase: 1.7 },
    { name: 'Puddle_MidRight', cx: 0.58, cz: 6.55, rx: 0.98, rz: 1.18, phase: 2.9 },
    { name: 'Puddle_NearCam', cx: -0.10, cz: 8.75, rx: 1.22, rz: 1.32, phase: 4.2 },
  ];

  for (const p of puddleSpecs) {
    const { geom, scaleX, scaleY } = createOrganicPuddleGeometry(p.rx, p.rz, p.phase);
    const reflector = new Reflector(geom, {
      clipBias: 0.002,
      textureWidth: 512,
      textureHeight: 512,
      color: 0xe6e4ec,
      shader: PuddleReflectorShader,
    });
    reflector.material.transparent = true;
    reflector.material.depthWrite = false;
    reflector.rotation.x = -Math.PI / 2;
    reflector.position.set(p.cx, 0.012, p.cz);
    reflector.scale.set(scaleX, scaleY, 1);
    reflector.name = p.name + '_Reflector';
    scene.add(reflector);
    handles.puddleReflectors.push(reflector);
  }

  return handles;
}
