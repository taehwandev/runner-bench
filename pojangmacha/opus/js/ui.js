// Presentation layer: the letterboxed 9:16 stage and the overlay controls
// (loading note, Start, Replay). Reflects player state; owns no timing.
import { ASPECT, TARGET } from './config.js';

// Largest 9:16 rect that fits the window, rendered at up to 1080x1920.
export function fitStage(winW, winH, devicePixelRatio) {
  let w = winW;
  let h = w / ASPECT;
  if (h > winH) {
    h = winH;
    w = h * ASPECT;
  }
  w = Math.floor(w);
  h = Math.floor(h);
  const pixelRatio = Math.min(devicePixelRatio || 1, TARGET.height / h);
  return { w, h, left: Math.floor((winW - w) / 2), top: Math.floor((winH - h) / 2), pixelRatio };
}

export function watchViewport(stage, onResize) {
  const apply = () => {
    const fit = fitStage(window.innerWidth, window.innerHeight, window.devicePixelRatio);
    Object.assign(stage.style, { width: `${fit.w}px`, height: `${fit.h}px`, left: `${fit.left}px`, top: `${fit.top}px` });
    stage.style.setProperty('--u', `${fit.h / 100}px`);
    onResize(fit);
  };
  window.addEventListener('resize', apply);
  apply();
  return () => window.removeEventListener('resize', apply);
}

export function createUI(root, { onPlay }) {
  const overlay = root.querySelector('#overlay');
  const button = root.querySelector('#play');
  const status = root.querySelector('#status');
  const kicker = root.querySelector('#kicker');

  button.addEventListener('click', () => onPlay());

  return {
    setLoading(message) {
      status.textContent = message;
      button.disabled = true;
      overlay.dataset.mode = 'loading';
    },
    setError(message) {
      status.textContent = message;
      overlay.dataset.mode = 'error';
    },
    show(state) {
      if (state === 'playing' || state === 'scrub') {
        overlay.hidden = true;
        return;
      }
      overlay.hidden = false;
      button.disabled = false;
      status.textContent = '';
      const ended = state === 'ended';
      overlay.dataset.mode = ended ? 'ended' : 'idle';
      button.textContent = ended ? 'Replay' : 'Start';
      button.setAttribute('aria-label', ended ? 'Replay the 30 second scene' : 'Start the 30 second scene');
      kicker.textContent = ended ? '끝 · The end' : '비 오는 밤 · 30 seconds';
      button.focus({ preventScroll: true, focusVisible: false });
    },
  };
}
