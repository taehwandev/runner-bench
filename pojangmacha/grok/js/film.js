import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { cameraPose } from "./camera-path.js";
import { shotAt } from "./timing.js";
import { drawingSize } from "./frame.js";
import { createLights, createHalo, applyBulb } from "./lights.js";
import { loadStreet } from "./load-street.js";
import { createReflection } from "./reflection.js";
import { createWeather } from "./weather.js";

export function createFilm(canvas) {
  const renderer = createRenderer(canvas);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090b10);
  scene.fog = new THREE.FogExp2(0x090b10, 0.034);
  const camera = new THREE.PerspectiveCamera(36, 9 / 16, 0.06, 40);
  const composer = createComposer(renderer, scene, camera);
  const reflection = createReflection(renderer);
  const weather = createWeather(scene);
  const rig = new THREE.Group();
  rig.name = "Lights";
  scene.add(rig);
  let street = null;
  let lights = null;
  let halo = null;
  let ready = false;
  let failed = false;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.2;

  async function load() {
    if (street) scene.remove(street.root);
    rig.clear();
    street = await loadStreet();
    failed = street.failed;
    scene.add(street.root);
    lights = createLights(rig, street.anchors);
    halo = createHalo(rig, street.anchors.bulb);
    street.puddles.forEach((puddle) => {
      puddle.material = reflection.material;
    });
    const ground = street.root.getObjectByName("Alley_Ground");
    reflection.setHidden([weather.rain, weather.steam, halo, ground, ...street.puddles].filter(Boolean));
    ready = true;
  }

  function renderAt(time) {
    if (!ready) return;
    const pose = cameraPose(time);
    camera.position.set(pose.position[0], pose.position[1], pose.position[2]);
    camera.up.set(0, 1, 0);
    camera.lookAt(pose.target[0], pose.target[1], pose.target[2]);
    camera.fov = pose.fov;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    weather.update(time, camera, street.anchors.steam);
    applyBulb(lights.bulb, lights.base, halo, time);
    reflection.update(scene, camera, time);
    renderer.toneMappingExposure = exposureFor(time);
    composer.render();
  }

  function resize(cssWidth, cssHeight) {
    const size = drawingSize(cssWidth, cssHeight, window.devicePixelRatio);
    renderer.setPixelRatio(1);
    renderer.setSize(size.width, size.height, false);
    camera.aspect = 9 / 16;
    camera.updateProjectionMatrix();
    composer.setSize(size.width, size.height);
    reflection.resize(size.width, size.height);
  }

  function dispose() {
    composer.dispose();
    reflection.dispose();
    pmrem.dispose();
    renderer.dispose();
  }

  return {
    load,
    renderAt,
    resize,
    dispose,
    get ready() { return ready; },
    get failed() { return failed; },
  };
}

function exposureFor(time) {
  return shotAt(time).id === "counter" ? 0.68 : 0.9;
}

function createRenderer(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.88;
  renderer.setClearColor(0x090b10, 1);
  return renderer;
}

function createComposer(renderer, scene, camera) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(540, 960), 0.18, 0.35, 0.96);
  composer.addPass(bloom);
  return composer;
}
