// Shot table, anchors, and weather limits. Motion code only reads this.

export const DURATION = 30;

export const SHOTS = [
  {
    id: "approach",
    t0: 0,
    t1: 12,
    settle: 0.4,
    from: { position: [0.22, 1.28, 0.85], target: [0.0, 1.48, -10.6], fov: 36 },
    to: { position: [0.04, 1.36, -3.55], target: [0.0, 1.42, -10.85], fov: 32 },
  },
  {
    id: "counter",
    t0: 12,
    t1: 20.5,
    settle: 0.3,
    from: { position: [-0.38, 1.34, -8.62], target: [0.32, 1.34, -11.35], fov: 44 },
    to: { position: [-0.02, 1.3, -8.86], target: [0.26, 1.28, -11.42], fov: 40 },
  },
  {
    id: "pullback",
    t0: 20.5,
    t1: 30,
    settle: 1.15,
    from: { position: [0.08, 1.34, -6.35], target: [0.0, 1.28, -11.0], fov: 34 },
    to: { position: [0.28, 2.42, 1.2], target: [-0.02, 1.12, -10.55], fov: 40 },
  },
];

export const ANCHORS = {
  bulb: [0.46, 1.66, -10.7],
  lantern: [-1.05, 2.05, -1.3],
  steam: [
    [-0.32, 1.05, -11.62],
    [0.12, 1.05, -11.62],
    [0.46, 1.05, -11.62],
  ],
};

export const TENT = {
  min: [-1.16, 0.9, -12.5],
  max: [1.16, 2.25, -9.0],
};

export const RAIN = {
  count: 880,
  x0: -1.45,
  x1: 1.45,
  z0: 2.4,
  z1: -13.4,
  top: 7.2,
  span: 7.0,
  speed0: 8.5,
  speed1: 13.5,
  len0: 0.32,
  len1: 0.58,
  width: 0.006,
};

export const STEAM = {
  perPot: 26,
  life: 2.7,
  rise: 0.72,
};

export const FRAME = { width: 9, height: 16, maxLongEdge: 1920, maxDpr: 1.5 };

export const MODEL_URL = "./models/scene.glb";
