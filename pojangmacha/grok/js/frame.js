import { FRAME } from "./config.js";

export function stageSize(viewWidth, viewHeight) {
  const aspect = FRAME.width / FRAME.height;
  let width = viewHeight * aspect;
  let height = viewHeight;
  if (width > viewWidth) {
    width = viewWidth;
    height = width / aspect;
  }
  return { width, height };
}

export function drawingSize(cssWidth, cssHeight, deviceRatio) {
  const ratio = Math.min(Math.max(deviceRatio || 1, 1), FRAME.maxDpr);
  let width = Math.max(1, Math.round(cssWidth * ratio));
  let height = Math.max(1, Math.round(cssHeight * ratio));
  const longEdge = Math.max(width, height);
  if (longEdge > FRAME.maxLongEdge) {
    const scale = FRAME.maxLongEdge / longEdge;
    width = Math.max(1, Math.round(width * scale));
    height = Math.max(1, Math.round(height * scale));
  }
  return { width, height };
}
