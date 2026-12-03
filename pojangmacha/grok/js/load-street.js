import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { ANCHORS, MODEL_URL } from "./config.js";
import { createFallbackStreet } from "./fallback-street.js";

const TUNING = {
  Filament: { emissiveIntensity: 1.6 },
  TarpInner: { emissiveIntensity: 0.14 },
  Neon: { emissiveIntensity: 2.2 },
  WindowWarm: { emissiveIntensity: 0.85 },
  WindowCool: { emissiveIntensity: 0.55 },
  BulbGlass: { transparent: true, opacity: 0.28, depthWrite: false },
  Plastic: { transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide },
  Bottle: { transparent: true, opacity: 0.62, depthWrite: false },
  TarpOuter: { roughness: 0.62 },
  Ground: { roughness: 0.84, metalness: 0.02 },
};

export function loadStreet() {
  const loader = new GLTFLoader();
  return new Promise((resolve) => {
    loader.load(MODEL_URL, (gltf) => {
      resolve(prepare(gltf.scene, false));
    }, undefined, () => {
      resolve(prepare(createFallbackStreet(), true));
    });
  });
}

function prepare(root, failed) {
  root.updateMatrixWorld(true);
  const puddles = [];
  root.traverse((obj) => {
    if (obj.isMesh && obj.material) tune(obj);
    if (obj.name.startsWith("Puddle_")) puddles.push(obj);
  });
  return {
    root,
    puddles,
    failed,
    anchors: {
      bulb: anchor(root, "Anchor_Bulb", ANCHORS.bulb),
      lantern: anchor(root, "Anchor_Lantern", ANCHORS.lantern),
      steam: ANCHORS.steam.map((point, index) => anchor(root, `Anchor_Steam_${index}`, point)),
    },
  };
}

function tune(obj) {
  const list = Array.isArray(obj.material) ? obj.material : [obj.material];
  list.forEach((material) => {
    const patch = TUNING[material.name];
    if (!patch) return;
    Object.assign(material, patch);
    if (material.name === "TarpInner" || material.name === "Filament") material.toneMapped = true;
  });
  if (obj.name.startsWith("Curtain_")) {
    const materials = Array.isArray(obj.material) ? obj.material : [obj.material];
    materials.forEach((material) => { material.side = THREE.DoubleSide; });
  }
}

function anchor(root, name, fallback) {
  const found = root.getObjectByName(name);
  if (!found) return fallback.slice();
  const position = found.getWorldPosition(new THREE.Vector3());
  return [position.x, position.y, position.z];
}
