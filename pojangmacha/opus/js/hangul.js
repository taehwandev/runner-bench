// Tiny stroke-based Hangul lettering so signs need no font files.
// Jamo are polylines in a unit box (y down); syllables place them in the
// standard initial / vowel / final slots.

const circle = (cx, cy, r, n = 28) =>
  Array.from({ length: n + 1 }, (_, i) => [cx + r * Math.cos((i / n) * Math.PI * 2), cy + r * Math.sin((i / n) * Math.PI * 2)]);

const JAMO = {
  'ㅍ': [[[0.08, 0.12], [0.92, 0.12]], [[0.33, 0.12], [0.33, 0.86]], [[0.67, 0.12], [0.67, 0.86]], [[0.02, 0.88], [0.98, 0.88]]],
  'ㅈ': [[[0.1, 0.12], [0.88, 0.12]], [[0.52, 0.12], [0.08, 0.92]], [[0.48, 0.48], [0.92, 0.92]]],
  'ㅊ': [[[0.5, 0.0], [0.5, 0.14]], [[0.1, 0.26], [0.9, 0.26]], [[0.52, 0.26], [0.08, 0.95]], [[0.48, 0.58], [0.92, 0.95]]],
  'ㅇ': [circle(0.5, 0.5, 0.4)],
  'ㅁ': [[[0.12, 0.12], [0.88, 0.12], [0.88, 0.88], [0.12, 0.88], [0.12, 0.1]]],
  'ㄴ': [[[0.15, 0.08], [0.15, 0.88], [0.92, 0.88]]],
  'ㄹ': [[[0.12, 0.1], [0.86, 0.1], [0.86, 0.48], [0.14, 0.48], [0.14, 0.88], [0.9, 0.88]]],
  'ㅂ': [[[0.15, 0.04], [0.15, 0.92]], [[0.85, 0.04], [0.85, 0.92]], [[0.15, 0.48], [0.85, 0.48]], [[0.15, 0.92], [0.85, 0.92]]],
  'ㅎ': [[[0.5, 0.0], [0.5, 0.12]], [[0.14, 0.22], [0.86, 0.22]], circle(0.5, 0.64, 0.27)],
  'ㅏ': [[[0.38, 0.0], [0.38, 1.0]], [[0.38, 0.5], [0.85, 0.5]]],
  'ㅐ': [[[0.25, 0.0], [0.25, 1.0]], [[0.78, 0.0], [0.78, 1.0]], [[0.25, 0.5], [0.78, 0.5]]],
  'ㅗ': [[[0.5, 0.05], [0.5, 0.55]], [[0.0, 0.58], [1.0, 0.58]]],
  'ㅡ': [[[0.0, 0.5], [1.0, 0.5]]],
};

const SYLLABLES = {
  '포': ['ㅍ', 'ㅗ'],
  '장': ['ㅈ', 'ㅏ', 'ㅇ'],
  '마': ['ㅁ', 'ㅏ'],
  '차': ['ㅊ', 'ㅏ'],
  '노': ['ㄴ', 'ㅗ'],
  '래': ['ㄹ', 'ㅐ'],
  '방': ['ㅂ', 'ㅏ', 'ㅇ'],
  '호': ['ㅎ', 'ㅗ'],
  '프': ['ㅍ', 'ㅡ'],
};

const HORIZONTAL_VOWELS = new Set(['ㅗ', 'ㅡ']);

function slots(parts) {
  const [, vowel, final] = parts;
  if (HORIZONTAL_VOWELS.has(vowel)) return [[0.14, 0.02, 0.86, 0.52], [0.02, 0.5, 0.98, 0.98]];
  if (final) return [[0.04, 0.04, 0.58, 0.5], [0.6, 0.0, 0.98, 0.6], [0.2, 0.62, 0.8, 0.98]];
  return [[0.04, 0.08, 0.6, 0.92], [0.62, 0.0, 0.98, 1.0]];
}

// Draws `text` centred in the box (x, y, w, h); each syllable is a square cell.
export function drawHangul(ctx, text, x, y, w, h, { vertical = false, weight = 0.11, gap = 0.18 } = {}) {
  const chars = [...text];
  const n = chars.length;
  const cell = vertical ? Math.min(w, h / (n + gap * (n - 1))) : Math.min(h, w / (n + gap * (n - 1)));
  const total = cell * n + cell * gap * (n - 1);
  ctx.lineWidth = cell * weight;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  chars.forEach((ch, i) => {
    const parts = SYLLABLES[ch];
    if (!parts) return;
    const ox = vertical ? x + (w - cell) / 2 : x + (w - total) / 2 + i * cell * (1 + gap);
    const oy = vertical ? y + (h - total) / 2 + i * cell * (1 + gap) : y + (h - cell) / 2;
    const boxes = slots(parts);
    parts.forEach((jamo, j) => {
      const [bx0, by0, bx1, by1] = boxes[j];
      for (const stroke of JAMO[jamo]) {
        ctx.beginPath();
        stroke.forEach(([sx, sy], k) => {
          const px = ox + cell * (bx0 + sx * (bx1 - bx0));
          const py = oy + cell * (by0 + sy * (by1 - by0));
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
      }
    });
  });
}
