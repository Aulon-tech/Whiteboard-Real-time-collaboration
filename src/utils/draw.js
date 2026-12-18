// Pure canvas drawing helpers. Every coordinate lives in the fixed 1920x1080 board space;
// the caller sets a transform that scales it to the real canvas size.

export const BOARD_WIDTH = 1920;
export const BOARD_HEIGHT = 1080;
const GRID_SPACING = 32;
const GRID_DOT_RADIUS = 1.6;
const GRID_COLOR = '#d6dae1';

/** Tools whose item is defined by two points: where the drag started and where it is now. */
export const SHAPE_TOOLS = new Set(['line', 'arrow', 'rect', 'ellipse']);

// --- Text metrics (shared by the canvas renderer and the on-screen text editor) ---------
export const TEXT_LINE_HEIGHT = 1.25;
/** Maps the 2–30 size slider to a font size of ~17–84 board pixels. */
export const textFontSize = (size) => Math.round(12 + size * 2.4);
export const textFont = (fontSize) =>
  `500 ${fontSize}px Inter, system-ui, -apple-system, 'Segoe UI', sans-serif`;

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

/** Freehand pen/eraser: quadratic curves through the midpoints for a smooth line. */
function drawFreehand(ctx, stroke) {
  const points = stroke.points;
  if (points.length === 1) {
    // A single click: draw a dot.
    const [p] = points;
    ctx.beginPath();
    ctx.arc(p.x, p.y, stroke.size / 2, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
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

/** Line, arrow, rectangle and ellipse between the two points a (start) and b (end). */
function drawShape(ctx, stroke) {
  const [a, b] = stroke.points;
  if (!a || !b) return;
  ctx.beginPath();
  switch (stroke.tool) {
    case 'rect':
      ctx.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
      break;
    case 'ellipse':
      ctx.ellipse(
        (a.x + b.x) / 2,
        (a.y + b.y) / 2,
        Math.abs(b.x - a.x) / 2,
        Math.abs(b.y - a.y) / 2,
        0,
        0,
        Math.PI * 2,
      );
      break;
    case 'arrow': {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      // Two short lines at ±26° from the end make the arrow head.
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      const length = Math.max(16, stroke.size * 3.5);
      const spread = Math.PI / 7;
      ctx.moveTo(b.x - length * Math.cos(angle - spread), b.y - length * Math.sin(angle - spread));
      ctx.lineTo(b.x, b.y);
      ctx.lineTo(b.x - length * Math.cos(angle + spread), b.y - length * Math.sin(angle + spread));
      break;
    }
    default: // line
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
  }
  ctx.stroke();
}

/** Multi-line text; points[0] is the top-left corner. */
function drawText(ctx, stroke) {
  const [p] = stroke.points;
  if (!p || !stroke.text) return;
  const fontSize = textFontSize(stroke.size);
  const lineHeight = fontSize * TEXT_LINE_HEIGHT;
  ctx.font = textFont(fontSize);
  ctx.textBaseline = 'top';
  // Same vertical offset as a CSS line box, so the text does not jump after editing.
  const offset = (lineHeight - fontSize) / 2;
  stroke.text.split('\n').forEach((line, i) => {
    ctx.fillText(line, p.x, p.y + offset + i * lineHeight);
  });
}

/**
 * Draws one item. Pen, shapes and text paint normally; eraser strokes use "destination-out",
 * which cuts transparent holes into the stroke layer only.
 */
export function drawStroke(ctx, stroke) {
  if (!stroke.points || stroke.points.length === 0) return;

  const isEraser = stroke.tool === 'eraser';
  ctx.save();
  ctx.globalCompositeOperation = isEraser ? 'destination-out' : 'source-over';
  ctx.strokeStyle = isEraser ? '#000' : stroke.color;
  ctx.fillStyle = isEraser ? '#000' : stroke.color;
  ctx.lineWidth = stroke.size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (stroke.tool === 'text') drawText(ctx, stroke);
  else if (SHAPE_TOOLS.has(stroke.tool)) drawShape(ctx, stroke);
  else drawFreehand(ctx, stroke);

  ctx.restore();
}

/** Draws items in order (later items on top, so erasers only affect what came before). */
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
