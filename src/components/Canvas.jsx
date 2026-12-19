// The drawing surface. Two stacked canvases:
//   1. grid layer   – the dot grid, drawn once per resize
//   2. stroke layer – all items; the eraser ("destination-out") only cuts into this layer
// On top: the brush cursor, other users' live cursors and the text editor.
// Coordinates are stored in a fixed 1920x1080 board space and scaled to fit the screen.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  BOARD_HEIGHT,
  BOARD_WIDTH,
  SHAPE_TOOLS,
  TEXT_LINE_HEIGHT,
  drawDotGrid,
  renderStrokes,
  textFont,
  textFontSize,
} from '../utils/draw.js';
import { Hand, Maximize2, Minus, Plus } from 'lucide-react';
import RemoteCursors from './RemoteCursors.jsx';

const MIN_POINT_DISTANCE = 1.5; // in board pixels; skips points that add nothing
const MAX_TEXT_LENGTH = 500;
const round1 = (n) => Math.round(n * 10) / 10;

/** Shift key: squares/circles for rect/ellipse, 45° steps for line/arrow. */
function constrainShape(tool, start, point) {
  const dx = point.x - start.x;
  const dy = point.y - start.y;
  if (tool === 'rect' || tool === 'ellipse') {
    const side = Math.max(Math.abs(dx), Math.abs(dy));
    return { x: round1(start.x + Math.sign(dx || 1) * side), y: round1(start.y + Math.sign(dy || 1) * side) };
  }
  const step = Math.PI / 4;
  const angle = Math.round(Math.atan2(dy, dx) / step) * step;
  const length = Math.hypot(dx, dy);
  return { x: round1(start.x + Math.cos(angle) * length), y: round1(start.y + Math.sin(angle) * length) };
}

// One shared 2D context for measuring text width in the editor.
let measureCtx = null;
function measureTextWidth(text, font) {
  measureCtx ??= document.createElement('canvas').getContext('2d');
  measureCtx.font = font;
  return Math.max(...text.split('\n').map((line) => measureCtx.measureText(line).width));
}

export default function Canvas({ board, tool, color, size, cursors, onCursorMove, onCursorLeave }) {
  const viewportRef = useRef(null);
  const surfaceRef = useRef(null);
  const gridCanvasRef = useRef(null);
  const strokeCanvasRef = useRef(null);
  const cursorRef = useRef(null);
  const textareaRef = useRef(null);
  const frameRef = useRef(0);
  const pointerIdRef = useRef(null);
  const panStartRef = useRef(null);
  const lastPointRef = useRef(null);
  const shapeStartRef = useRef(null);
  const draftRef = useRef(null);
  const [view, setView] = useState({ width: 0, height: 0, scale: 1, dpr: 1 });
  const [camera, setCamera] = useState({ zoom: 1, x: 0, y: 0 });
  const [panMode, setPanMode] = useState(false);
  const [draft, setDraft] = useState(null); // text being typed: { x, y, value } in board space

  // --- Fit the 16:9 board into the available space -----------------------------------
  useEffect(() => {
    const viewport = viewportRef.current;
    const measure = () => {
      const { clientWidth, clientHeight } = viewport;
      const scale = Math.min(clientWidth / BOARD_WIDTH, clientHeight / BOARD_HEIGHT);
      if (scale <= 0) return;
      const next = {
        width: Math.floor(BOARD_WIDTH * scale),
        height: Math.floor(BOARD_HEIGHT * scale),
        scale,
        dpr: window.devicePixelRatio || 1,
      };
      setView((prev) =>
        prev.width === next.width && prev.height === next.height && prev.dpr === next.dpr ? prev : next,
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(viewport);
    window.addEventListener('resize', measure); // also catches devicePixelRatio changes (zoom)
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  // --- Rendering ---------------------------------------------------------------------
  const redraw = useCallback(() => {
    const canvas = strokeCanvasRef.current;
    if (!canvas || canvas.width === 0) return;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(canvas.width / BOARD_WIDTH, 0, 0, canvas.height / BOARD_HEIGHT, 0, 0);
    renderStrokes(ctx, board.strokesRef.current.values());
  }, [board]);

  // Batch many updates (local points + remote changes) into one redraw per frame.
  const scheduleRedraw = useCallback(() => {
    if (frameRef.current) return;
    frameRef.current = requestAnimationFrame(() => {
      frameRef.current = 0;
      redraw();
    });
  }, [redraw]);

  useEffect(() => {
    const unsubscribe = board.subscribe(scheduleRedraw);
    scheduleRedraw();
    // Text drawn before the Inter web font finished loading is redrawn with it.
    document.fonts?.ready.then(scheduleRedraw);
    return () => {
      unsubscribe();
      cancelAnimationFrame(frameRef.current);
      frameRef.current = 0;
    };
  }, [board, scheduleRedraw]);

  // Resize the canvas backing stores for the screen's devicePixelRatio, then repaint.
  useLayoutEffect(() => {
    if (!view.width) return;
    for (const canvas of [gridCanvasRef.current, strokeCanvasRef.current]) {
      canvas.width = Math.round(view.width * view.dpr);
      canvas.height = Math.round(view.height * view.dpr);
    }
    const grid = gridCanvasRef.current;
    const gctx = grid.getContext('2d');
    gctx.setTransform(grid.width / BOARD_WIDTH, 0, 0, grid.height / BOARD_HEIGHT, 0, 0);
    drawDotGrid(gctx);
    redraw();
  }, [view, redraw]);

  // --- Text tool ---------------------------------------------------------------------
  const updateDraft = (next) => {
    draftRef.current = next;
    setDraft(next);
  };

  /** Saves the text being typed (if any). Safe to call twice (blur + click). */
  const commitText = useCallback(() => {
    const current = draftRef.current;
    if (!current) return;
    draftRef.current = null;
    setDraft(null);
    const text = current.value.replace(/\s+$/, '');
    if (text.trim()) {
      board.addItem({ tool: 'text', color, size, text, points: [{ x: current.x, y: current.y }] });
    }
  }, [board, color, size]);

  // Switching to another tool finishes the text.
  useEffect(() => {
    if (tool !== 'text') commitText();
  }, [tool, commitText]);

  useEffect(() => {
    if (draft && document.activeElement !== textareaRef.current) textareaRef.current?.focus();
  }, [draft]);

  // --- Pointer input -----------------------------------------------------------------
  const toBoardPoint = (event, rect) => ({
    x: round1(((event.clientX - rect.left) / rect.width) * BOARD_WIDTH),
    y: round1(((event.clientY - rect.top) / rect.height) * BOARD_HEIGHT),
  });

  const moveBrushCursor = (event, rect) => {
    const cursor = cursorRef.current;
    if (!cursor) return;
    if (event.pointerType === 'touch') {
      cursor.style.opacity = '0';
      return;
    }
    cursor.style.transform = `translate(${(event.clientX - rect.left) / camera.zoom}px, ${(event.clientY - rect.top) / camera.zoom}px) translate(-50%, -50%)`;
    cursor.style.opacity = '1';
  };

  const handlePointerDown = (event) => {
    if (event.target === textareaRef.current) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (pointerIdRef.current !== null) return;
    event.preventDefault();

    if (panMode) {
      pointerIdRef.current = event.pointerId;
      panStartRef.current = { x: event.clientX, y: event.clientY, cameraX: camera.x, cameraY: camera.y };
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* keep pan working without capture */ }
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const point = toBoardPoint(event, rect);
    if (tool === 'text') {
      if (draftRef.current) commitText();
      else updateDraft({ x: point.x, y: point.y, value: '' });
      return;
    }

    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* drawing still works without capture */ }
    pointerIdRef.current = event.pointerId;
    lastPointRef.current = point;
    shapeStartRef.current = SHAPE_TOOLS.has(tool) ? point : null;
    moveBrushCursor(event, rect);
    board.startStroke({ tool, color, size }, point);
  };

  const handlePointerMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    moveBrushCursor(event, rect);
    const current = toBoardPoint(event, rect);
    onCursorMove?.(current);
    if (event.pointerId !== pointerIdRef.current) return;
    if (panStartRef.current) {
      const start = panStartRef.current;
      setCamera((currentCamera) => ({ ...currentCamera, x: start.cameraX + event.clientX - start.x, y: start.cameraY + event.clientY - start.y }));
      return;
    }
    if (shapeStartRef.current) {
      board.setShapeEnd(event.shiftKey ? constrainShape(tool, shapeStartRef.current, current) : current);
      return;
    }
    const native = event.nativeEvent;
    const events = native.getCoalescedEvents?.().length ? native.getCoalescedEvents() : [native];
    const points = [];
    for (const e of events) {
      const p = toBoardPoint(e, rect);
      const last = lastPointRef.current;
      if (last && Math.hypot(p.x - last.x, p.y - last.y) < MIN_POINT_DISTANCE) continue;
      points.push(p);
      lastPointRef.current = p;
    }
    board.appendPoints(points);
  };

  const finishStroke = (event) => {
    if (event.pointerId !== pointerIdRef.current) return;
    pointerIdRef.current = null;
    lastPointRef.current = null;
    shapeStartRef.current = null;
    if (panStartRef.current) {
      panStartRef.current = null;
      return;
    }
    board.endStroke();
  };

  const zoomBy = (factor) => setCamera((current) => ({ ...current, zoom: Math.min(3, Math.max(0.5, Math.round(current.zoom * factor * 100) / 100)) }));
  const handleWheel = (event) => {
    event.preventDefault();
    zoomBy(event.deltaY < 0 ? 1.1 : 0.9);
  };

  const handlePointerLeave = () => {
    if (pointerIdRef.current !== null) return;
    if (cursorRef.current) cursorRef.current.style.opacity = '0';
    onCursorLeave?.();
  };

  // --- Render ------------------------------------------------------------------------
  const isEraser = tool === 'eraser';
  const showBrush = tool === 'pen' || isEraser;
  const cursorSize = Math.max(size * view.scale, 4);

  let editorStyle = null;
  if (draft) {
    const fontSize = textFontSize(size) * view.scale;
    const font = textFont(fontSize);
    const lines = draft.value.split('\n').length;
    editorStyle = {
      left: draft.x * view.scale,
      top: draft.y * view.scale,
      font,
      lineHeight: TEXT_LINE_HEIGHT,
      color,
      width: Math.max(measureTextWidth(draft.value || ' ', font) + fontSize, fontSize * 4),
      height: lines * fontSize * TEXT_LINE_HEIGHT,
    };
  }

  return (
    <div className="canvas-viewport" ref={viewportRef} onWheel={handleWheel}>
      <div className="canvas-view-controls glass" role="group" aria-label="Canvas zoom and movement">
        <button type="button" className="canvas-view-button" aria-label="Zoom out" title="Zoom out" onClick={() => zoomBy(1 / 1.2)}><Minus size={18} /></button>
        <span className="canvas-zoom-value" aria-live="polite">{Math.round(camera.zoom * 100)}%</span>
        <button type="button" className="canvas-view-button" aria-label="Zoom in" title="Zoom in" onClick={() => zoomBy(1.2)}><Plus size={18} /></button>
        <button type="button" className={'canvas-view-button' + (panMode ? ' is-active' : '')} aria-label={panMode ? 'Disable move canvas' : 'Move canvas'} title={panMode ? 'Turn off canvas movement' : 'Drag to move canvas'} aria-pressed={panMode} onClick={() => setPanMode((value) => !value)}><Hand size={18} /></button>
        <button type="button" className="canvas-view-button" aria-label="Reset zoom and position" title="Reset view" onClick={() => setCamera({ zoom: 1, x: 0, y: 0 })}><Maximize2 size={17} /></button>
      </div>
      <div
        ref={surfaceRef}
        className={`canvas-surface tool-${tool}${panMode ? ' is-panning' : ''}`}
        style={{ width: view.width, height: view.height, transform: 'translate3d(' + camera.x + 'px, ' + camera.y + 'px, 0) scale(' + camera.zoom + ')', transformOrigin: 'center center' }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        onPointerLeave={handlePointerLeave}
        role="img"
        aria-label="Shared whiteboard. Draw with the mouse, pen or finger. Use the hand button to move the canvas and plus or minus to zoom."
      >
        <canvas ref={gridCanvasRef} className="canvas-layer" aria-hidden="true" />
        <canvas ref={strokeCanvasRef} className="canvas-layer" aria-hidden="true" />

        <RemoteCursors cursors={cursors} scale={view.scale} />

        {draft && (
          <textarea
            ref={textareaRef}
            className="text-editor"
            style={editorStyle}
            value={draft.value}
            maxLength={MAX_TEXT_LENGTH}
            spellCheck={false}
            aria-label="Text on the board. Enter to save, Shift+Enter for a new line, Escape to cancel."
            onChange={(e) => updateDraft({ ...draftRef.current, value: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                commitText();
              } else if (e.key === 'Escape') {
                e.preventDefault();
                updateDraft(null);
              }
            }}
            onBlur={commitText}
          />
        )}

        {showBrush && (
          <div
            ref={cursorRef}
            className={`brush-cursor${isEraser ? ' is-eraser' : ''}`}
            style={{
              width: cursorSize,
              height: cursorSize,
              borderColor: isEraser ? '#6b7280' : color,
              background: isEraser ? 'rgba(255,255,255,0.85)' : `${color}22`,
            }}
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  );
}
