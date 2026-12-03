/**
 * Pojangmacha — Rainy Night (30s cinematic portrait Three.js scene).
 *
 * Exposes window.__scene = { shot, time, playing, seek(t) }
 * Plays once from Start button (0s -> 30s), then shows Replay.
 */

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

import { loadSceneAssets } from './assets.js';
import { DURATION, updateCameraForTime } from './camera-director.js';
import { createEffects } from './effects.js';

const TARGET_WIDTH = 1080;
const TARGET_HEIGHT = 1920;

const stageEl = document.getElementById('stage');
const overlayEl = document.getElementById('overlay');
const actionBtn = document.getElementById('action-btn');
const loadingNote = document.getElementById('loading-note');
const progressBar = document.getElementById('progress-bar');

/** Generate a procedural night-alley equirectangular environment map for wet reflections */
function createNightEnvironment(renderer) {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  // Deep rainy night sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0.0, '#070d1a');
  sky.addColorStop(0.45, '#101c30');
  sky.addColorStop(0.55, '#191418');
  sky.addColorStop(1.0, '#05070c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  // Warm orange pojangmacha glow band
  const warm = ctx.createRadialGradient(w * 0.5, h * 0.52, 4, w * 0.5, h * 0.52, 56);
  warm.addColorStop(0.0, 'rgba(255, 160, 72, 0.95)');
  warm.addColorStop(0.45, 'rgba(255, 92, 24, 0.45)');
  warm.addColorStop(1.0, 'rgba(255, 80, 20, 0)');
  ctx.fillStyle = warm;
  ctx.fillRect(0, 0, w, h);

  // Cool cyan neon reflection accent
  const cyan = ctx.createRadialGradient(w * 0.25, h * 0.42, 2, w * 0.25, h * 0.42, 34);
  cyan.addColorStop(0.0, 'rgba(60, 210, 255, 0.65)');
  cyan.addColorStop(1.0, 'rgba(40, 180, 255, 0)');
  ctx.fillStyle = cyan;
  ctx.fillRect(0, 0, w, h);

  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromEquirectangular(tex);
  tex.dispose();
  pmrem.dispose();
  return envRT.texture;
}

/** Build the warm-vs-cool cinematic rainy night lighting rig */
function createLighting(scene) {
  // Cool indigo rainy night sky / dark asphalt bounce
  const hemi = new THREE.HemisphereLight(0x3a588c, 0x0e1018, 0.72);
  scene.add(hemi);

  // Subtle moonlight / distant street rim from high back-left
  const moon = new THREE.DirectionalLight(0x6490cc, 0.72);
  moon.position.set(-4.5, 9.5, 6.5);
  scene.add(moon);

  // Primary hanging incandescent bulb inside the pojangmacha
  const bulbBaseIntensity = 7.2;
  const bulbLight = new THREE.PointLight(0xff9f45, bulbBaseIntensity, 12.5, 1.55);
  bulbLight.position.set(0.0, 1.78, -0.26);
  bulbLight.castShadow = true;
  bulbLight.shadow.mapSize.set(1024, 1024);
  bulbLight.shadow.bias = -0.0015;
  bulbLight.shadow.near = 0.1;
  bulbLight.shadow.far = 12;
  scene.add(bulbLight);

  // Secondary warm interior bulb illuminating back orange tarp & menu board
  const backBulb = new THREE.PointLight(0xff6b1e, 4.2, 8.5, 1.65);
  backBulb.position.set(-0.55, 1.90, -1.25);
  scene.add(backBulb);

  // Warm orange tent bounce spilling onto stools, counter front & wet alley floor
  const spillBaseIntensity = 3.6;
  const tentSpillLight = new THREE.PointLight(0xff6c24, spillBaseIntensity, 10.5, 1.75);
  tentSpillLight.position.set(0.0, 1.32, 1.45);
  scene.add(tentSpillLight);

  // Entrance hanging lantern warm accent
  const lanternLight = new THREE.PointLight(0xff5a1a, 2.2, 6.0, 1.9);
  lanternLight.position.set(1.58, 1.72, 0.92);
  scene.add(lanternLight);

  // Cool cyan neon sign on upper left alley wall
  const cyanNeon = new THREE.PointLight(0x28cfff, 3.8, 9.5, 1.8);
  cyanNeon.position.set(-1.82, 4.05, 4.85);
  scene.add(cyanNeon);

  // Distant red neon sign on upper right alley wall
  const redNeon = new THREE.PointLight(0xff3828, 2.4, 8.0, 1.9);
  redNeon.position.set(1.82, 3.80, 7.65);
  scene.add(redNeon);

  return {
    bulbLight,
    bulbBaseIntensity,
    tentSpillLight,
    spillBaseIntensity,
  };
}

async function init() {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stageEl.insertBefore(renderer.domElement, stageEl.firstChild);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x060a14);
  scene.fog = new THREE.FogExp2(0x070c17, 0.052);
  scene.environment = createNightEnvironment(renderer);

  const camera = new THREE.PerspectiveCamera(46, 9 / 16, 0.08, 60);

  // Post-processing with tasteful bloom for the glowing orange tarp, hanging bulb & neon
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(TARGET_WIDTH, TARGET_HEIGHT),
    0.34, // strength
    0.52, // radius
    0.84  // threshold
  );
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  const lights = createLighting(scene);

  let assetHandles;
  try {
    assetHandles = await loadSceneAssets(scene);
  } catch (err) {
    console.error('Failed to load GLB assets:', err);
    loadingNote.textContent = 'Failed to load 3D assets. Serve via HTTP.';
    return;
  }

  const updateEffects = createEffects(scene, assetHandles, lights);

  // Resize handler locked to the 9:16 letterboxed stage (capped at 1080x1920)
  function handleResize() {
    const rect = stageEl.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.min(TARGET_WIDTH, Math.max(270, Math.round(rect.width * dpr)));
    const h = Math.min(TARGET_HEIGHT, Math.max(480, Math.round(rect.height * dpr)));
    renderer.setPixelRatio(1);
    renderer.setSize(w, h, false);
    composer.setSize(w, h);
    bloomPass.resolution.set(w, h);
    camera.aspect = 9 / 16;
    camera.updateProjectionMatrix();
  }
  handleResize();
  window.addEventListener('resize', () => {
    handleResize();
    renderAtTime(state.time);
  });

  // Playback state
  const state = {
    time: 0.0,
    shot: 1,
    playing: false,
    startedOnce: false,
    lastFrameMs: 0,
  };

  function updateUI() {
    const pct = (state.time / DURATION) * 100;
    progressBar.style.width = `${pct.toFixed(2)}%`;

    if (state.playing) {
      overlayEl.classList.add('hidden');
    } else if (state.time >= DURATION) {
      actionBtn.textContent = 'Replay';
      loadingNote.textContent = '';
      overlayEl.classList.remove('hidden');
    } else if (!state.startedOnce) {
      actionBtn.textContent = 'Start';
      loadingNote.textContent = '';
      overlayEl.classList.remove('hidden');
    }
  }

  function renderAtTime(t) {
    state.time = Math.min(DURATION, Math.max(0, Number(t) || 0));
    state.shot = updateCameraForTime(camera, state.time);
    updateEffects(state.time);
    composer.render();
    updateUI();
  }

  function startPlayback() {
    state.startedOnce = true;
    state.playing = true;
    state.time = 0.0;
    state.lastFrameMs = performance.now();
    overlayEl.classList.add('hidden');
    renderAtTime(0.0);
  }

  actionBtn.disabled = false;
  actionBtn.textContent = 'Start';
  loadingNote.textContent = '';
  actionBtn.addEventListener('click', startPlayback);

  // Animation loop (strictly driven by wall-clock elapsed seconds, clamped at 30.0s)
  function tick(nowMs) {
    requestAnimationFrame(tick);
    if (!state.playing) return;

    const dt = Math.min(0.1, Math.max(0, (nowMs - state.lastFrameMs) / 1000));
    state.lastFrameMs = nowMs;
    const nextT = state.time + dt;

    if (nextT >= DURATION) {
      state.playing = false;
      renderAtTime(DURATION);
    } else {
      renderAtTime(nextT);
    }
  }

  // Expose deterministic control contract
  window.__scene = {
    get shot() {
      return state.shot;
    },
    get time() {
      return state.time;
    },
    get playing() {
      return state.playing;
    },
    seek(t) {
      const clamped = Math.min(DURATION, Math.max(0, Number(t) || 0));
      state.playing = false;
      state.startedOnce = true;
      overlayEl.style.transition = 'none';
      if (clamped < DURATION) {
        overlayEl.classList.add('hidden');
      } else {
        overlayEl.classList.remove('hidden');
      }
      renderAtTime(clamped);
      void overlayEl.offsetWidth;
      overlayEl.style.transition = '';
    },
  };

  // Render initial poster frame at t = 0 behind the Start button
  renderAtTime(0.0);
  requestAnimationFrame(tick);
}

init();
