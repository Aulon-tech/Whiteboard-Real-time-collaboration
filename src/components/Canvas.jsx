// The drawing surface. Two stacked canvases:
//   1. grid layer   – the dot grid, drawn once per resize
//   2. stroke layer – all strokes; the eraser ("destination-out") only cuts into this layer
// Coordinates are stored in a fixed 1920x1080 board space and scaled to fit the screen.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { BOARD_HEIGHT, BOARD_WIDTH, drawDotGrid, renderStrokes } from '../utils/draw.js';

const MIN_POINT_DISTANCE = 1.5; // in board pixels; skips points that add nothing
const round1 = (n) => Math.round(n * 10) / 10;

export default function Canvas({ board, tool, color, size }) {
  const viewportRef = useRef(null);
  const surfaceRef = useRef(null);
  const gridCanvasRef = useRef(null);
  const strokeCanvasRef = useRef(null);
  const cursorRef = useRef(null);
  const frameRef = useRef(0);
  const pointerIdRef = useRef(null);
  const lastPointRef = useRef(null);
  const [view, setView] = useState({ width: 0, height: 0, scale: 1, dpr: 1 });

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

  // --- Pointer input -----------------------------------------------------------------
  const toBoardPoint = (event, rect) => ({
    x: round1(((event.clientX - rect.left) / rect.width) * BOARD_WIDTH),
    y: round1(((event.clientY - rect.top) / rect.height) * BOARD_HEIGHT),
  });

  const moveCursor = (event, rect) => {
    const cursor = cursorRef.current;
    if (!cursor) return;
    if (event.pointerType === 'touch') {
      cursor.style.opacity = '0';
      return;
    }
    cursor.style.transform = `translate(${event.clientX - rect.left}px, ${event.clientY - rect.top}px) translate(-50%, -50%)`;
    cursor.style.opacity = '1';
  };

  const handlePointerDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (pointerIdRef.current !== null) return; // ignore a second finger
    event.preventDefault();
    try {
      event.currentTarget.setPointerCapture(event.pointerId); // keep receiving moves outside the board
    } catch {
      // capture can fail for pointers the browser no longer tracks; drawing still works
    }
    pointerIdRef.current = event.pointerId;

    const rect = event.currentTarget.getBoundingClientRect();
    const point = toBoardPoint(event, rect);
    lastPointRef.current = point;
    moveCursor(event, rect);
    board.startStroke({ tool, color, size }, point);
  };

  const handlePointerMove = (event) => {
    const rect = event.currentTarget.getBoundingClientRect();
    moveCursor(event, rect);
    if (event.pointerId !== pointerIdRef.current) return;

    // Coalesced events give every intermediate position the browser saw → smoother lines.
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
    board.endStroke();
  };

  const hideCursor = () => {
    if (pointerIdRef.current === null && cursorRef.current) cursorRef.current.style.opacity = '0';
  };

  const cursorSize = Math.max(size * view.scale, 4);
  const isEraser = tool === 'eraser';

  return (
    <div className="canvas-viewport" ref={viewportRef}>
      <div
        ref={surfaceRef}
        className="canvas-surface"
        style={{ width: view.width, height: view.height }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={finishStroke}
        onPointerCancel={finishStroke}
        onPointerLeave={hideCursor}
        role="img"
        aria-label="Shared whiteboard. Draw with the mouse, pen or finger."
      >
        <canvas ref={gridCanvasRef} className="canvas-layer" aria-hidden="true" />
        <canvas ref={strokeCanvasRef} className="canvas-layer" aria-hidden="true" />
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
      </div>
    </div>
  );
}
