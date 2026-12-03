// Scene-wide constants. Three.js world: x across the alley, y up, +z toward
// the alley mouth (Blender -Y). The tent sits at the origin, dead end at z=-3.4.

export const DURATION = 30;
export const SEED = 20261203;

export const TARGET = { width: 1080, height: 1920 };
export const ASPECT = TARGET.width / TARGET.height;

export const ALLEY = { halfWidth: 1.8, zEnd: -3.4, zMouth: 32 };

// Tent footprint (must match blender/build_tent.py).
export const TENT = {
  halfWidth: 1.42,
  zBack: -2.3,
  zFront: 0.9,
  zOverhang: 1.12,
  eave: 1.98,
  ridge: 2.55,
  valanceBottom: 1.86,
};

export const FOG = { color: 0x0a0e16, density: 0.042 };

export const COLORS = {
  bulb: [1.0, 0.66, 0.36],
  tarpGlow: [1.0, 0.5, 0.16],
  neon: [1.0, 0.22, 0.62],
  hof: [0.25, 0.85, 1.0],
  lampCool: [0.72, 0.88, 1.0],
  lampWarm: [1.0, 0.72, 0.45],
  sky: [0.1, 0.13, 0.19],
};

// Named empties exported from Blender that carry lights.
export const LIGHTS = [
  { node: 'light_bulb', color: COLORS.bulb, intensity: 5.5, distance: 0, shadow: true, key: 'bulb' },
  { node: 'light_lamp_cool', color: COLORS.lampCool, intensity: 3.0, distance: 10 },
  { node: 'light_lamp_warm', color: COLORS.lampWarm, intensity: 2.6, distance: 8 },
  { node: 'light_sign_noraebang', color: COLORS.neon, intensity: 3.2, distance: 9 },
  { node: 'light_sign_hof', color: COLORS.hof, intensity: 2.2, distance: 7 },
];

// Light that leaks through the glowing tarp onto walls and the wet floor
// (positions in three.js space, no shadows).
export const TARP_SPILL = [
  { pos: [0, 1.0, 1.75], intensity: 1.5, distance: 8 },
  { pos: [-1.62, 1.3, -0.6], intensity: 1.0, distance: 4 },
  { pos: [1.62, 1.3, -0.6], intensity: 1.0, distance: 4 },
  { pos: [0, 2.9, -0.4], intensity: 0.5, distance: 5 },
];

export const STEAM_EMITTERS = [
  { node: 'steam_tteok', count: 70, radius: 0.22, rate: 1.0, size: 1.0 },
  { node: 'steam_eomuk', count: 60, radius: 0.2, rate: 0.9, size: 0.9 },
  { node: 'steam_soup', count: 44, radius: 0.11, rate: 1.15, size: 0.85 },
];

export const RAIN = {
  count: 26000,
  top: 13,
  speed: 8.5,
  wind: [0.35, 0, 0.6],
  depthWindow: 30, // drops wrap around the camera along z
};
