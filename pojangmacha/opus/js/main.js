// Bootstrap: load the Blender assets, assemble the scene, wire the player,
// the overlay and window.__scene. Every frame is a pure function of time t.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ALLEY, DURATION, STEAM_EMITTERS } from './config.js';
import { createDrips } from './drips.js';
import { applyFog, createEnvironment, createGlow, createSky } from './environment.js';
import { bulbPowerAt, createBulbUniforms, createLighting } from './lighting.js';
import { createMaterialLibrary, dressScene } from './materials.js';
import { createPlayer } from './player.js';
import { createPost } from './post.js';
import { createPuddles } from './puddles.js';
import { createRain } from './rain.js';
import { cameraAt } from './shots.js';
import { createSplashes } from './splashes.js';
import { createSteam } from './steam.js';
import { puddleMask, softSprite } from './textures.js';
import { createUI, watchViewport } from './ui.js';

const POSTER_TIME = 8.4;

const stage = document.getElementById('stage');
const canvas = document.getElementById('view');
const player = createPlayer();
const ui = createUI(document, { onPlay: () => player.play() });
ui.setLoading('Loading…');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.03, 200);
camera.layers.enable(1);
let frame = null; // last rendered camera state
let world = null;

async function build() {
  const loader = new GLTFLoader();
  const [alley, tent] = await Promise.all([loader.loadAsync('assets/alley.glb'), loader.loadAsync('assets/tent.glb')]);
  scene.add(alley.scene, tent.scene);
  scene.updateMatrixWorld(true);

  const nodes = {};
  scene.traverse((o) => {
    if (o.name) nodes[o.name] = o;
  });

  const bulbUniforms = createBulbUniforms();
  const mask = puddleMask();
  const lib = createMaterialLibrary({ puddleMask: mask, bulbUniforms });
  dressScene(alley.scene, lib, { inTent: false });
  dressScene(tent.scene, lib, { inTent: true });

  applyFog(scene);
  scene.environment = createEnvironment(renderer);
  scene.environmentIntensity = 0.5;
  scene.add(createSky());

  const lighting = createLighting(scene, nodes, lib.bulb_glass, bulbUniforms);
  const pu = lighting.particleUniforms;
  const depth = ALLEY.zMouth - ALLEY.zEnd;
  const puddles = createPuddles({
    mask,
    width: ALLEY.halfWidth * 2,
    depth,
    center: { x: 0, z: (ALLEY.zMouth + ALLEY.zEnd) / 2 },
    resolution: { x: 540, y: 960 },
  });
  const emitters = STEAM_EMITTERS.map((e) => nodes[e.node].getWorldPosition(new THREE.Vector3()));
  const effects = [createRain(pu), createDrips(pu), createSplashes(pu), createSteam(pu, emitters, bulbUniforms), puddles];
  effects.forEach((e) => scene.add(e.object));
  const glow = createGlow(softSprite());
  glow.objects.forEach((o) => scene.add(o));

  const post = createPost(renderer, scene, camera);
  return { lighting, effects, glow, post, puddles, bulbUniforms };
}

function renderFrame(t, { fade } = {}) {
  if (!world) return;
  frame = cameraAt(t);
  camera.position.set(...frame.pos);
  camera.lookAt(...frame.look);
  camera.fov = frame.fov;
  camera.updateProjectionMatrix();
  renderer.toneMappingExposure = frame.exposure;
  world.lighting.update(frame.t, camera.position);
  world.glow.update(world.bulbUniforms.uBulbPos.value, bulbPowerAt(frame.t), world.bulbUniforms.uTarpGlow.value < 0.5);
  for (const e of world.effects) e.update(frame.t, camera);
  world.post.render(frame.t, fade ?? frame.fade);
}

function renderCurrent() {
  if (player.state === 'idle') renderFrame(POSTER_TIME, { fade: 0 });
  else renderFrame(player.time);
}

function loop() {
  requestAnimationFrame(loop);
  if (player.playing) {
    player.tick();
    renderFrame(player.time);
  }
}

player.onChange((state) => {
  if (!world) return; // before load the overlay stays in its loading state
  ui.show(state);
  if (state === 'ended') renderFrame(DURATION);
});

// After a scrub via __scene.seek() the overlay is hidden for clean frames;
// a click/tap on the picture or Enter/Space starts playback from 0 again.
stage.addEventListener('click', (e) => {
  if (world && player.state === 'scrub' && e.target === canvas) player.play();
});
window.addEventListener('keydown', (e) => {
  if (world && player.state === 'scrub' && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault();
    player.play();
  }
});

window.__scene = {
  get shot() {
    return frame ? frame.shot : 1;
  },
  get shotName() {
    return frame ? frame.name : '';
  },
  get time() {
    return player.time;
  },
  get playing() {
    return player.playing;
  },
  duration: DURATION,
  ready: false,
  play() {
    if (world) player.play();
  },
  seek(t) {
    player.seek(t);
    renderFrame(player.time);
    return player.time;
  },
};

let fit = null;
function applySize() {
  if (!fit) return;
  renderer.setPixelRatio(fit.pixelRatio);
  renderer.setSize(fit.w, fit.h, false);
  if (!world) return;
  world.post.setSize(fit.w, fit.h, fit.pixelRatio);
  world.puddles.setResolution(Math.round((fit.w * fit.pixelRatio) / 2), Math.round((fit.h * fit.pixelRatio) / 2));
  if (!player.playing) renderCurrent();
}
// Size the letterboxed stage immediately so the loading/error text has room.
watchViewport(stage, (f) => {
  fit = f;
  applySize();
});

build()
  .then((w) => {
    world = w;
    applySize();
    // Warm up every shot once so shaders/shadow maps compile before Start.
    for (const t of [3, 13, 19, 25]) renderFrame(t);
    renderCurrent();
    window.__scene.ready = true;
    ui.show(player.state);
    requestAnimationFrame(loop);
  })
  .catch((err) => {
    console.error(err);
    ui.setError('Could not load the scene. Serve this folder over HTTP (e.g. python3 -m http.server).');
  });
