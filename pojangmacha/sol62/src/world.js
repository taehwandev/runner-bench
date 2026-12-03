import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { addSurfaceDetail } from './surfaces.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { addPavement } from './pavement.js';
import { addSigns } from './signs.js';
import { addWeather } from './weather.js';

function setEnvironment(scene, renderer) {
  const studio = new THREE.Scene();
  studio.background = new THREE.Color(0x182b41);
  const cards = [
    [0xffb174, 2.5, [0, 4, -1.4], [4, 4]],
    [0x8ac9ff, .85, [-4, 3.9, 4.4], [4, 5]],
    [0xff7e89, .5, [3.3, 1.3, 1.9], [1.8, 3.4]],
  ];
  for (const [color, intensity, position, size] of cards) {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) });
    const card = new THREE.Mesh(new THREE.PlaneGeometry(...size), material);
    card.position.set(...position);
    card.lookAt(0, .9, -.4);
    studio.add(card);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, .085).texture;
  scene.environmentIntensity = .46;
  for (const card of studio.children) {
    card.geometry.dispose();
    card.material.dispose();
  }
  pmrem.dispose();
}

function point(scene, color, intensity, position, distance) {
  const lamp = new THREE.PointLight(color, intensity, distance, 2);
  lamp.position.set(...position);
  scene.add(lamp);
  return lamp;
}

function addLight(scene, bulb) {
  const hemisphere = new THREE.HemisphereLight(0x9ac5f3, 0x794a48, .79);
  scene.add(hemisphere);
  const moon = new THREE.DirectionalLight(0x9abaea, .81);
  moon.position.set(-1, 4, 2.5);
  scene.add(moon);
  point(scene, 0xff9a4b, 13, bulb.toArray(), 7);
  point(scene, 0xff7e30, 5.5, [0, 1.94, -2.4], 5);
  point(scene, 0xffb474, 6.5, [-.16, 2.33, .57], 7);
  point(scene, 0x47bce9, 22, [-2.62, 3.05, 4.85], 10);
  point(scene, 0xed709b, 9, [2.4, 2.48, 1.32], 7);
  point(scene, 0x698ceb, 11, [.7, 3.9, -5.6], 9);
  point(scene, 0x287daf, 16, [2.4, 4.4, 9.65], 9);
}

function anchor(model, name) {
  const object = model.getObjectByName(name);
  if (!object) throw new Error(`Missing tent anchor: ${name}`);
  return object.getWorldPosition(new THREE.Vector3());
}

function composerFor(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  const antialias = new ShaderPass(FXAAShader);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(450,800), .28, .58, .88));
  composer.addPass(new OutputPass());
  composer.addPass(antialias);
  return { composer, antialias };
}

export async function createWorld(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x192738);
  scene.fog = new THREE.FogExp2(0x1d2b40, .054);
  const camera = new THREE.PerspectiveCamera(47, 9 / 16, .075, 55);
  const loader = new GLTFLoader();
  const [tent, alley] = await Promise.all(['tent', 'alley'].map(name =>
    loader.loadAsync(new URL(`../assets/${name}.glb`, import.meta.url).href)));
  scene.add(tent.scene, alley.scene);
  addSurfaceDetail(tent.scene, alley.scene);
  setEnvironment(scene, renderer);
  addLight(scene, anchor(tent.scene, 'Bulb'));
  addSigns(scene);

  const updatePavement = addPavement(scene);
  const updateWeather = addWeather(scene, ['StockSteam', 'SkewerSteam'].map(name => anchor(tent.scene, name)));
  const { composer, antialias } = composerFor(renderer, scene, camera);

  return {
    resize() {
      const width = Math.min(1080, Math.max(9, Math.round(canvas.clientWidth * devicePixelRatio)));
      const height = Math.round(width * 16 / 9);
      renderer.setSize(width, height, false);
      composer.setSize(width, height);
      antialias.uniforms.resolution.value.set(1 / width, 1 / height);
    },
    draw(time, frame) {
      camera.position.set(...frame.position);
      camera.lookAt(...frame.target);
      if (camera.fov !== frame.fov) {
        camera.fov = frame.fov;
        camera.updateProjectionMatrix();
      }
      updateWeather(time);
      updatePavement(time);
      composer.render(0);
    },
  };
}
