export function softDiscTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  const paint = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  paint.addColorStop(0, "rgba(255,255,255,1)");
  paint.addColorStop(0.35, "rgba(255,255,255,0.55)");
  paint.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = paint;
  ctx.fillRect(0, 0, 128, 128);
  return canvas;
}
