// Procedural textures painted on canvases at load time (seeded, no files).
import * as THREE from 'three';
import { ALLEY, SEED, TENT } from './config.js';
import { drawHangul } from './hangul.js';
import { fbm2, makeNoise2, mulberry32 } from './rng.js';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { c, ctx: c.getContext('2d') };
}

function toTexture(c, { srgb = true, repeat = true } = {}) {
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

// Per-pixel painter: fn(x, y) -> [r, g, b] in 0..255.
function paint(c, ctx, fn) {
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const d = img.data;
  for (let y = 0; y < c.height; y++) {
    for (let x = 0; x < c.width; x++) {
      const [r, g, b] = fn(x, y);
      const i = (y * c.width + x) * 4;
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

const n2 = makeNoise2(SEED);

// Tileable fbm: blend 4 offset samples so wrap edges match.
function tileFbm(x, y, period, octaves = 4) {
  const fx = x / period;
  const fy = y / period;
  const s = (a, b) => fbm2(n2, a, b, octaves);
  const k = 8;
  const a = s(fx * k, fy * k);
  const b = s((fx - 1) * k, fy * k);
  const c = s(fx * k, (fy - 1) * k);
  const d = s((fx - 1) * k, (fy - 1) * k);
  return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
}

export function asphalt() {
  const S = 512;
  const { c, ctx } = canvas(S, S);
  const rand = mulberry32(SEED + 1);
  paint(c, ctx, (x, y) => {
    const f = tileFbm(x, y, S, 5);
    const v = 26 + f * 34 + rand() * 16;
    return [v, v * 0.99, v * 1.02];
  });
  // pale aggregate stones
  for (let i = 0; i < 1800; i++) {
    const v = 70 + rand() * 60;
    ctx.fillStyle = `rgba(${v},${v},${v * 0.97},${0.25 + rand() * 0.4})`;
    ctx.beginPath();
    ctx.arc(rand() * S, rand() * S, 0.6 + rand() * 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
  // cracks / tar seams
  ctx.strokeStyle = 'rgba(5,5,6,0.7)';
  for (let i = 0; i < 7; i++) {
    let x = rand() * S;
    let y = rand() * S;
    ctx.lineWidth = 1 + rand() * 2.5;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 14; k++) {
      x += (rand() - 0.5) * 50;
      y += (rand() - 0.2) * 30;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return toTexture(c);
}

export function brick(dark = false) {
  const S = 512; // one tile == 1 m
  const { c, ctx } = canvas(S, S);
  const rand = mulberry32(SEED + (dark ? 3 : 2));
  ctx.fillStyle = dark ? '#3a3430' : '#6b625a';
  ctx.fillRect(0, 0, S, S);
  const rows = 16;
  const cols = 5;
  const rh = S / rows;
  const cw = S / cols;
  const bump = canvas(S, S);
  bump.ctx.fillStyle = '#222';
  bump.ctx.fillRect(0, 0, S, S);
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * cw * 0.5;
    for (let k = -1; k < cols + 1; k++) {
      const x = k * cw + off + 2;
      const y = r * rh + 2;
      const base = dark ? [70, 38, 30] : [120, 52, 36];
      const j = rand();
      const tone = 0.7 + rand() * 0.45;
      const col = base.map((v, i) => Math.min(255, v * tone + (j > 0.9 ? [30, 18, 10][i] : 0)));
      ctx.fillStyle = `rgb(${col[0] | 0},${col[1] | 0},${col[2] | 0})`;
      ctx.fillRect(x, y, cw - 4, rh - 4);
      bump.ctx.fillStyle = `rgb(${200 + rand() * 40 | 0},0,0)`;
      bump.ctx.fillRect(x, y, cw - 4, rh - 4);
    }
  }
  // soot and efflorescence
  const img = ctx.getImageData(0, 0, S, S);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4;
      const f = 0.65 + 0.6 * tileFbm(x, y, S, 4);
      img.data[i] *= f;
      img.data[i + 1] *= f;
      img.data[i + 2] *= f;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { map: toTexture(c), bump: toTexture(bump.c, { srgb: false }) };
}

export function plaster(rgb) {
  const S = 512; // one tile == 2 m
  const { c, ctx } = canvas(S, S);
  const rand = mulberry32(SEED + rgb[0]);
  paint(c, ctx, (x, y) => {
    const f = tileFbm(x, y, S, 5);
    const g = 0.72 + f * 0.5 + (rand() - 0.5) * 0.05;
    return rgb.map((v) => Math.min(255, v * g));
  });
  // hairline cracks and patch repairs
  ctx.strokeStyle = 'rgba(20,18,16,0.5)';
  for (let i = 0; i < 6; i++) {
    let x = rand() * S;
    let y = rand() * S;
    ctx.lineWidth = 0.8 + rand();
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 10; k++) {
      x += (rand() - 0.5) * 40;
      y += rand() * 30;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = `rgba(${rgb[0] * 1.1 | 0},${rgb[1] * 1.1 | 0},${rgb[2] * 1.05 | 0},0.35)`;
    ctx.fillRect(rand() * S, rand() * S, 30 + rand() * 90, 20 + rand() * 60);
  }
  const tex = toTexture(c);
  tex.repeat.set(0.5, 0.5);
  return tex;
}

export function tile() {
  const S = 512; // one tile == 1 m, 10 cm ceramic tiles
  const { c, ctx } = canvas(S, S);
  const rand = mulberry32(SEED + 7);
  ctx.fillStyle = '#4c4a45';
  ctx.fillRect(0, 0, S, S);
  const n = 10;
  const w = S / n;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const v = 150 + rand() * 40;
      ctx.fillStyle = `rgb(${v | 0},${v * 0.96 | 0},${v * 0.88 | 0})`;
      ctx.fillRect(i * w + 2, j * w + 2, w - 4, w - 4);
    }
  }
  return toTexture(c);
}

function tarpBase(ctx, w, h, rand) {
  ctx.fillStyle = '#ff8426';
  ctx.fillRect(0, 0, w, h);
  // weave
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = `rgba(120,40,0,${0.05 + rand() * 0.05})`;
    ctx.fillRect(0, y, w, 1);
  }
  for (let x = 0; x < w; x += 2) {
    ctx.fillStyle = `rgba(255,200,120,${0.03 + rand() * 0.04})`;
    ctx.fillRect(x, 0, 1, h);
  }
  // stains / water marks
  for (let i = 0; i < 26; i++) {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, `rgba(90,30,5,${0.1 + rand() * 0.15})`);
    g.addColorStop(1, 'rgba(90,30,5,0)');
    ctx.save();
    ctx.translate(rand() * w, rand() * h);
    ctx.scale(20 + rand() * 80, 10 + rand() * 50);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function tarp() {
  const S = 512; // one tile == 1 m
  const { c, ctx } = canvas(S, S);
  const rand = mulberry32(SEED + 11);
  tarpBase(ctx, S, S, rand);
  // welded seam
  ctx.fillStyle = 'rgba(110,35,0,0.55)';
  ctx.fillRect(0, S * 0.47, S, 10);
  ctx.fillStyle = 'rgba(255,170,90,0.25)';
  ctx.fillRect(0, S * 0.47 + 10, S, 3);
  return toTexture(c);
}

export function valance() {
  const W = 1024;
  const H = 320; // u across 2.94 m, v from valance bottom (1.86) to ridge (2.55)
  const { c, ctx } = canvas(W, H);
  const rand = mulberry32(SEED + 12);
  tarpBase(ctx, W, H, rand);
  // canvas y=0 is the top; v=0 (bottom of valance) is canvas bottom
  ctx.fillStyle = 'rgba(150,20,10,0.9)';
  ctx.fillRect(0, H - 22, W, 10);
  ctx.strokeStyle = 'rgba(18,36,110,0.95)';
  drawHangul(ctx, '포장마차', W * 0.16, H * 0.3, W * 0.68, H * 0.6, { weight: 0.13, gap: 0.22 });
  return toTexture(c, { repeat: false });
}

export function sign(text, { bg, fg, glow, vertical }) {
  const W = vertical ? 256 : 640;
  const H = vertical ? 768 : 256;
  const { c, ctx } = canvas(W, H);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, Math.max(W, H) * 0.7);
  g.addColorStop(0, 'rgba(255,255,255,0.25)');
  g.addColorStop(1, 'rgba(0,0,0,0.35)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = glow;
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.shadowColor = glow;
  ctx.shadowBlur = 24;
  ctx.strokeStyle = fg;
  const pad = 40;
  drawHangul(ctx, text, pad, pad, W - pad * 2, H - pad * 2, { vertical, weight: 0.14 });
  return toTexture(c, { repeat: false });
}

export function windowInterior(warm) {
  const W = 256;
  const H = 256; // one tile == 1 m
  const { c, ctx } = canvas(W, H);
  const rand = mulberry32(SEED + (warm ? 21 : 22));
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (warm) {
    g.addColorStop(0, '#ffcf8a');
    g.addColorStop(1, '#a8501e');
  } else {
    g.addColorStop(0, '#7fb2ff');
    g.addColorStop(1, '#1d3a78');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // curtain folds
  for (let x = 0; x < W; x += 6 + rand() * 8) {
    ctx.fillStyle = `rgba(0,0,0,${0.08 + rand() * 0.18})`;
    ctx.fillRect(x, 0, 2 + rand() * 4, H);
  }
  // shelf / silhouette blobs
  ctx.fillStyle = 'rgba(20,10,5,0.55)';
  for (let i = 0; i < 3; i++) ctx.fillRect(rand() * W, H * (0.5 + rand() * 0.4), 20 + rand() * 60, 8 + rand() * 50);
  return toTexture(c);
}

export function menuBoard() {
  const W = 512;
  const H = 200;
  const { c, ctx } = canvas(W, H);
  const rand = mulberry32(SEED + 31);
  ctx.fillStyle = '#e8e2d0';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#b8261a';
  ctx.fillRect(0, 0, W, 34);
  ctx.lineCap = 'round';
  for (let r = 0; r < 4; r++) {
    const y = 56 + r * 36;
    let x = 22;
    ctx.strokeStyle = r % 2 ? '#1c1c1c' : '#7a1a10';
    ctx.lineWidth = 5;
    while (x < W * 0.62) {
      const w = 10 + rand() * 18;
      ctx.beginPath();
      ctx.moveTo(x, y + (rand() - 0.5) * 6);
      ctx.lineTo(x + w, y + (rand() - 0.5) * 6);
      ctx.moveTo(x + w * 0.5, y - 10);
      ctx.lineTo(x + w * 0.5, y + 10);
      ctx.stroke();
      x += w + 8;
    }
    ctx.fillStyle = '#1c1c1c';
    for (let d = 0; d < 4; d++) ctx.fillRect(W * 0.74 + d * 22, y - 8, 14, 16);
  }
  return toTexture(c, { repeat: false });
}

export function softSprite(inner = 'rgba(255,255,255,1)', outer = 'rgba(255,255,255,0)') {
  const S = 128;
  const { c, ctx } = canvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.25, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return toTexture(c, { srgb: false, repeat: false });
}

// Soft, lumpy puff for steam (alpha in red channel).
export function steamPuff() {
  const S = 128;
  const { c, ctx } = canvas(S, S);
  paint(c, ctx, (x, y) => {
    const dx = (x - S / 2) / (S / 2);
    const dy = (y - S / 2) / (S / 2);
    const r = Math.sqrt(dx * dx + dy * dy);
    const f = fbm2(n2, x / 22 + 40, y / 22 + 40, 4);
    const v = Math.max(0, 1 - r * (1.05 + 0.5 * (1 - f))) ** 1.6 * (0.55 + f * 0.9);
    const a = Math.min(255, v * 255);
    return [a, a, a];
  });
  return toTexture(c, { srgb: false, repeat: false });
}

// Rain beads on clear vinyl: a height field turned into a normal map.
export function dropletNormals() {
  const S = 256;
  const h = new Float32Array(S * S);
  const rand = mulberry32(SEED + 41);
  for (let i = 0; i < 260; i++) {
    const cx = rand() * S;
    const cy = rand() * S;
    const r = 1.5 + rand() * rand() * 7;
    const elong = 1 + rand() * 1.5 * (rand() < 0.2 ? 1 : 0);
    for (let y = Math.floor(cy - r * elong) - 1; y <= cy + r * elong + 1; y++) {
      for (let x = Math.floor(cx - r) - 1; x <= cx + r + 1; x++) {
        const dx = (x - cx) / r;
        const dy = (y - cy) / (r * elong);
        const d = 1 - (dx * dx + dy * dy);
        if (d > 0) {
          const k = ((y + S) % S) * S + ((x + S) % S);
          h[k] = Math.max(h[k], Math.sqrt(d) * r * 0.25);
        }
      }
    }
  }
  const { c, ctx } = canvas(S, S);
  paint(c, ctx, (x, y) => {
    const at = (a, b) => h[((b + S) % S) * S + ((a + S) % S)];
    const nx = at(x - 1, y) - at(x + 1, y);
    const ny = at(x, y - 1) - at(x, y + 1);
    const len = Math.hypot(nx, ny, 1);
    return [(nx / len) * 127 + 128, (ny / len) * 127 + 128, (1 / len) * 127 + 128];
  });
  return toTexture(c, { srgb: false });
}

// Puddle mask over the alley floor in world xz (r = water amount).
export const PUDDLE_MAP = {
  x0: -ALLEY.halfWidth,
  z0: ALLEY.zEnd,
  w: ALLEY.halfWidth * 2,
  d: ALLEY.zMouth - ALLEY.zEnd,
};

const HERO_PUDDLES = [
  // x, z, rx, rz, strength — placed where the camera lingers
  [0.15, 19.8, 0.75, 1.9, 1.0],
  [-0.35, 13.5, 0.6, 1.4, 0.9],
  [0.35, 8.6, 0.7, 1.3, 1.0],
  [0.05, 3.4, 0.95, 1.5, 1.0],
  [-0.9, 1.7, 0.45, 0.6, 0.8],
  [0.8, 5.6, 0.45, 0.9, 0.8],
];

export function puddleMask() {
  const W = 128;
  const H = 1280;
  const data = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) {
    const z = PUDDLE_MAP.z0 + (j / (H - 1)) * PUDDLE_MAP.d;
    for (let i = 0; i < W; i++) {
      const x = PUDDLE_MAP.x0 + (i / (W - 1)) * PUDDLE_MAP.w;
      let f = fbm2(n2, x * 0.9 + 100, z * 0.55, 4);
      // water collects toward the middle drain line
      f += 0.12 * (1 - Math.abs(x) / ALLEY.halfWidth) - 0.05;
      let m = THREE.MathUtils.smoothstep(f, 0.52, 0.6);
      for (const [px, pz, rx, rz, s] of HERO_PUDDLES) {
        const dx = (x - px) / rx;
        const dz = (z - pz) / rz;
        const wob = 0.18 * fbm2(n2, x * 3, z * 3, 2);
        const e = 1 - Math.sqrt(dx * dx + dz * dz) + wob;
        m = Math.max(m, s * THREE.MathUtils.smoothstep(e, 0.0, 0.18));
      }
      // dry under the tent and against the curbs
      const inTent = Math.abs(x) < TENT.halfWidth - 0.05 && z < TENT.zFront - 0.1 && z > TENT.zBack;
      if (inTent) m *= 0.0;
      if (Math.abs(x) > ALLEY.halfWidth - 0.25) m *= 0.0;
      const v = Math.round(m * 255);
      const k = (j * W + i) * 4;
      data[k] = v;
      data[k + 1] = v;
      data[k + 2] = v;
      data[k + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat);
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
