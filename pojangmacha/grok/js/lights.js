import * as THREE from "three";
import { softDiscTexture } from "./soft-texture.js";
import { bulbGain } from "./bulb.js";

export function createLights(scene, anchors) {
  scene.add(new THREE.HemisphereLight(0x31445c, 0x14110e, 0.42));
  const cool = new THREE.DirectionalLight(0x9aafc8, 0.28);
  cool.position.set(-3.2, 7.5, 3.4);
  scene.add(cool);
  const bulb = new THREE.PointLight(0xffb15a, 11, 9, 2);
  bulb.position.set(...anchors.bulb);
  scene.add(bulb);
  const lantern = new THREE.PointLight(0xffc894, 5, 6, 2);
  lantern.position.set(...anchors.lantern);
  scene.add(lantern);
  const pots = new THREE.PointLight(0xff8a3a, 1.4, 2.2, 2);
  pots.position.set(0.1, 1.15, -11.45);
  scene.add(pots);
  return { bulb, base: 11 };
}

export function createHalo(scene, position) {
  const material = new THREE.SpriteMaterial({
    map: new THREE.CanvasTexture(softDiscTexture()),
    color: 0xffa24a,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const sprite = new THREE.Sprite(material);
  sprite.position.set(...position);
  sprite.scale.set(0.55, 0.55, 1);
  sprite.renderOrder = 2;
  sprite.name = "BulbHalo";
  scene.add(sprite);
  return sprite;
}

export function applyBulb(light, base, halo, time) {
  const gain = bulbGain(time);
  light.intensity = base * gain;
  if (halo) halo.material.opacity = 0.38 + gain * 0.12;
}
