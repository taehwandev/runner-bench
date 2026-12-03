import { DURATION } from "./config.js";
import { stageSize } from "./frame.js";
import { advancePlayback, beginPlayback, createPlayback, seekPlayback } from "./playback.js";
import { shotAt } from "./timing.js";
import { createFilm } from "./film.js";
import { createOverlay } from "./overlay.js";

const stage = document.querySelector("#stage");
const canvas = document.querySelector("#view");
const overlay = createOverlay(document.querySelector("#overlay"));
const film = createFilm(canvas);
let playback = createPlayback();
let raf = 0;
let modeKey = "";

const api = {
  shot: "approach",
  time: 0,
  playing: false,
  seek,
};

function show(mode, message = "") {
  const key = `${mode}|${message}`;
  if (key === modeKey) return;
  modeKey = key;
  overlay.setMode(mode, message);
}

function chrome(state) {
  if (!film.ready) return show("loading", "Loading the street.");
  if (state.playing) return show("hidden");
  if (film.failed) return show("error", "The street model did not load.");
  if (state.time >= DURATION) return show("replay");
  return show("start");
}

function publish(state) {
  playback = state;
  api.time = state.time;
  api.playing = state.playing;
  api.shot = shotAt(state.time).id;
  film.renderAt(state.time);
  chrome(state);
}

function seek(t) {
  publish(seekPlayback(playback, t, performance.now()));
}

function tick(now) {
  const next = advancePlayback(playback, now);
  publish(next);
  if (next.playing) raf = requestAnimationFrame(tick);
}

function playFromStart() {
  cancelAnimationFrame(raf);
  publish(beginPlayback(performance.now()));
  raf = requestAnimationFrame(tick);
}

async function onPress() {
  if (film.failed) {
    show("loading", "Loading the street.");
    modeKey = "";
    await film.load();
    publish(playback);
    return;
  }
  playFromStart();
}

function fit() {
  const size = stageSize(window.innerWidth, window.innerHeight);
  stage.style.width = `${size.width}px`;
  stage.style.height = `${size.height}px`;
  film.resize(size.width, size.height);
  if (film.ready) film.renderAt(playback.time);
}

window.__scene = api;
overlay.onPlay(onPress);
window.addEventListener("resize", fit);
fit();
film.load().then(() => publish(playback));

window.addEventListener("pagehide", () => {
  cancelAnimationFrame(raf);
  film.dispose();
});
