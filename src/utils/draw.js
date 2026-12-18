// Pure canvas drawing helpers. Every coordinate lives in the fixed 1920x1080 board space;
// the caller sets a transform that scales it to the real canvas size.

export const BOARD_WIDTH = 1920;
export const BOARD_HEIGHT = 1080;
const GRID_SPACING = 32;
const GRID_DOT_RADIUS = 1.6;
const GRID_COLOR = '#d6dae1';

/** Subtle dot grid for the background layer (never touched by the eraser). */
export function drawDotGrid(ctx) {
  ctx.clearRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
  ctx.fillStyle = GRID_COLOR;
  ctx.beginPath();
  for (let x = GRID_SPACING; x < BOARD_WIDTH; x += GRID_SPACING) {
    for (let y = GRID_SPACING; y < BOARD_HEIGHT; y += GRID_SPACING) {
      ctx.moveTo(x + GRID_DOT_RADIUS, y);
      ctx.arc(x, y, GRID_DOT_RADIUS, 0, Math.PI * 2);
    }
  }
  ctx.fill();
}

/**
 * Draws one stroke. Pen strokes paint normally; eraser strokes use "destination-out",
 * which cuts transparent holes into the stroke layer only.
 */
export function drawStroke(ctx, stroke) {
  const points = stroke.points;
  if (!points || points.length === 0) return;

  const isEraser = stroke.tool === 'eraser';
  ctx.save();
  ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
  ctx.strokeStyle = isEraser ? '#000' : stroke.color;
  ctx.fillStyle = isEraser ? '#000' : stroke.color;
  ctx.lineWidth = stroke.size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (points.length === 1) {
    // A single click: draw a dot.
    const [p] = points;
    ctx.beginPath();
    ctx.arc(p.x, p.y, stroke.size / 2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Quadratic curves through the midpoints give a smooth line instead of a polyline.
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length - 1; i++) {
      const midX = (points[i].x + points[i + 1].x) / 2;
      const midY = (points[i].y + points[i + 1].y) / 2;
      ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
    }
    const last = points[points.length - 1];
    ctx.lineTo(last.x, last.y);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draws strokes in order (later strokes on top, so erasers only affect what came before). */
export function renderStrokes(ctx, strokes) {
  for (const stroke of strokes) drawStroke(ctx, stroke);
}

/** Renders the board at full 1920x1080 resolution on white and downloads it as a PNG. */
export function exportBoardPNG(strokes, fileName = 'whiteboard.png') {
  // Strokes go on their own layer first so erasers do not punch through the white background.
  const layer = document.createElement('canvas');
  layer.width = BOARD_WIDTH;
  layer.height = BOARD_HEIGHT;
  renderStrokes(layer.getContext('2d'), strokes);

  const out = document.createElement('canvas');
  out.width = BOARD_WIDTH;
  out.height = BOARD_HEIGHT;
  const ctx = out.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, BOARD_WIDTH, BOARD_HEIGHT);
  ctx.drawImage(layer, 0, 0);

  return new Promise((resolve, reject) => {
    out.toBlob((blob) => {
      if (!blob) return reject(new Error('Could not export the board.'));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      resolve();
    }, 'image/png');
  });
}
