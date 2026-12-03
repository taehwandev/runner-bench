import { createPlayer } from './player.js';

const canvas = document.querySelector('.picture');
const card = document.querySelector('.card');
const button = card.querySelector('button');
const status = card.querySelector('.status');
const progress = document.querySelector('.progress');

function show(mode, fraction) {
  if (card.dataset.mode !== mode) {
    card.dataset.mode = mode;
    card.inert = mode === 'playing' || mode === 'scrubbing';
    button.textContent = mode === 'ended' ? 'Replay' : 'Start';
  }
  progress.style.transform = `scaleX(${fraction})`;
}

async function boot() {
  try {
    const { createWorld } = await import('./world.js');
    const world = await createWorld(canvas);
    const player = createPlayer(world.draw, show);
    const resize = () => {
      world.resize();
      player.render();
    };
    resize();
    window.__scene = player.api;
    window.addEventListener('resize', resize);
    button.addEventListener('click', player.start);
    button.disabled = false;
    status.textContent = '';
  } catch (error) {
    card.dataset.mode = 'error';
    status.textContent = 'The scene could not load. Reload to try again.';
    console.error(error);
  }
}
boot();
