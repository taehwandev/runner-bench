import * as THREE from "three";
import { ANCHORS } from "./config.js";

export function createFallbackStreet() {
  const root = new THREE.Group();
  root.name = "FallbackStreet";
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 16.8),
    new THREE.MeshStandardMaterial({ color: 0x141820, roughness: 0.7 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.name = "Alley_Ground";
  root.add(ground);
  const tent = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 1.3, 3.2),
    new THREE.MeshStandardMaterial({
      color: 0xd86a22,
      emissive: 0xff6a1a,
      emissiveIntensity: 0.6,
      side: THREE.DoubleSide,
    }),
  );
  tent.position.set(0, 1.5, -10.7);
  tent.name = "Tent_Roof";
  root.add(tent);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 12, 8),
    new THREE.MeshStandardMaterial({ color: 0xffe1b0, emissive: 0xffc27a, emissiveIntensity: 4 }),
  );
  bulb.position.set(...ANCHORS.bulb);
  bulb.name = "Bulb_Filament";
  root.add(bulb);
  const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.7, 24), new THREE.MeshStandardMaterial());
  puddle.rotation.x = -Math.PI / 2;
  puddle.position.set(0.1, 0.02, -6.1);
  puddle.name = "Puddle_0";
  root.add(puddle);
  return root;
}
