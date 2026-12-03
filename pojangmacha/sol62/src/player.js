import { duration, frameAt } from './timeline.js';

export function createPlayer(draw, show) {
  let time = 0;
  let playing = false;
  let began = 0;
  let animation = 0;
  let mode = 'ready';

  function render() {
    draw(time, frameAt(time));
    show(mode, time / duration);
  }

  function tick(now) {
    time = Math.min(duration, Math.max(0, (now - began) / 1000));
    if (time === duration) {
      playing = false;
      mode = 'ended';
    } else {
      animation = requestAnimationFrame(tick);
    }
    render();
  }

  function start() {
    cancelAnimationFrame(animation);
    time = 0;
    playing = true;
    mode = 'playing';
    began = performance.now();
    animation = requestAnimationFrame(tick);
    render();
  }

  const api = {
    get shot() { return frameAt(time).shot; },
    get time() { return time; },
    get playing() { return playing; },
    seek(seconds) {
      if (typeof seconds !== 'number' || Number.isNaN(seconds)) return;
      cancelAnimationFrame(animation);
      time = Math.min(Math.max(0, seconds), duration);
      playing = false;
      mode = time === duration ? 'ended' : time === 0 ? 'ready' : 'scrubbing';
      render();
    },
  };
  return { api, render, start };
}
