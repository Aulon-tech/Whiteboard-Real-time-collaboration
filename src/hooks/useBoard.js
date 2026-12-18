// Firebase sync for everything drawn on one board (pen/eraser strokes, shapes and text).
//
// Items live in a Map inside a ref (not React state) so drawing never re-renders React.
// Components call subscribe(fn) to be told when they should redraw the canvas.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onChildAdded,
  onChildChanged,
  onChildRemoved,
  onValue,
  push,
  ref,
  remove,
  serverTimestamp,
  set,
  update,
} from 'firebase/database';
import { db } from '../firebase.js';
import { randomString } from '../utils/id.js';
import { SHAPE_TOOLS } from '../utils/draw.js';

const SYNC_INTERVAL_MS = 40; // how often an item in progress is sent to Firebase
const MIN_SHAPE_SIZE = 3; // shapes smaller than this (a plain click) are discarded

/** Firebase may return arrays as objects ({0:…,1:…}); always give back an array. */
function normalizeStroke(value) {
  const points = Array.isArray(value.points) ? value.points : Object.values(value.points ?? {});
  return { ...value, points: points.filter(Boolean) };
}

/** A plain copy that is safe to send to Firebase (fresh point objects, server timestamp). */
function toRemote(stroke) {
  return { ...stroke, points: stroke.points.map((p) => ({ x: p.x, y: p.y })), createdAt: serverTimestamp() };
}

export function useBoard(roomId, { userId, userName, onRemoteClear }) {
  const strokesRef = useRef(new Map()); // strokeId -> item, in drawing order
  const listenersRef = useRef(new Set());
  const activeRef = useRef(null); // the item this user is drawing right now
  const redoStackRef = useRef([]); // items this user undid, newest last
  const nameRef = useRef(userName);
  const remoteClearRef = useRef(onRemoteClear);
  const [loading, setLoading] = useState(Boolean(db));

  nameRef.current = userName;
  remoteClearRef.current = onRemoteClear;

  const strokesPath = `boards/${roomId}/strokes`;

  const notify = useCallback(() => {
    listenersRef.current.forEach((fn) => fn());
  }, []);

  const subscribe = useCallback((fn) => {
    listenersRef.current.add(fn);
    return () => listenersRef.current.delete(fn);
  }, []);

  // --- Listen to Firebase -------------------------------------------------------------
  useEffect(() => {
    strokesRef.current = new Map();
    redoStackRef.current = [];
    notify();
    if (!db) return undefined;

    setLoading(true);
    const strokesDbRef = ref(db, strokesPath);
    const metaDbRef = ref(db, `boards/${roomId}/meta/lastClear`);
    // Our own item in progress is ahead of what Firebase echoes back, so ignore its echoes.
    const isOwnActive = (key) => activeRef.current?.id === key;

    const upsert = (snap) => {
      if (isOwnActive(snap.key)) return;
      strokesRef.current.set(snap.key, normalizeStroke(snap.val()));
      notify();
    };

    let firstMeta = true;
    const unsubscribers = [
      // onChildAdded first fires once for every existing item → the board loads its history.
      onChildAdded(strokesDbRef, upsert),
      // Fires ~every 40ms while someone is drawing → live strokes and shapes.
      onChildChanged(strokesDbRef, upsert),
      onChildRemoved(strokesDbRef, (snap) => {
        if (isOwnActive(snap.key)) activeRef.current.cancelled = true; // board cleared mid-stroke
        strokesRef.current.delete(snap.key);
        notify();
      }),
      // One-time read just to know when the initial load is done.
      onValue(strokesDbRef, () => setLoading(false), { onlyOnce: true }),
      // Tells us when someone else cleared the board (for the toast).
      onValue(metaDbRef, (snap) => {
        const info = snap.val();
        if (firstMeta) {
          firstMeta = false;
          return;
        }
        if (info && info.userId !== userId) {
          redoStackRef.current = [];
          remoteClearRef.current?.(info.name || 'Someone');
        }
      }),
    ];

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      if (activeRef.current?.timer) clearTimeout(activeRef.current.timer);
      activeRef.current = null;
    };
  }, [roomId, userId, strokesPath, notify]);

  // --- Writing ------------------------------------------------------------------------
  /**
   * Creates a new item with push() (time-ordered key) and returns its id.
   * With activate=true it becomes the item in progress *before* the write, so the
   * synchronous local echo from Firebase is ignored instead of replacing it.
   */
  const createItem = useCallback(
    (item, { activate = false } = {}) => {
      const newRef = db ? push(ref(db, strokesPath)) : null;
      const id = newRef ? newRef.key : `local_${randomString(10)}`;
      if (activate) {
        activeRef.current = { id, stroke: item, timer: null, lastSent: performance.now(), cancelled: false };
      }
      strokesRef.current.set(id, item);
      notify();
      if (newRef) set(newRef, toRemote(item)).catch(console.error);
      return id;
    },
    [strokesPath, notify],
  );

  const removeItem = useCallback(
    (id) => {
      strokesRef.current.delete(id);
      notify();
      if (db && !id.startsWith('local_')) remove(ref(db, `${strokesPath}/${id}`)).catch(console.error);
    },
    [strokesPath, notify],
  );

  /** Sends the current points of the active item to Firebase. */
  const flush = useCallback(() => {
    const active = activeRef.current;
    if (!active) return;
    if (active.timer) clearTimeout(active.timer);
    active.timer = null;
    if (!db || active.cancelled) return;
    active.lastSent = performance.now();
    update(ref(db, `${strokesPath}/${active.id}`), {
      points: active.stroke.points.map((p) => ({ x: p.x, y: p.y })),
    }).catch(console.error);
  }, [strokesPath]);

  /** Throttle: at most one update every SYNC_INTERVAL_MS, always sending the latest points. */
  const scheduleFlush = useCallback(() => {
    const active = activeRef.current;
    if (!db || !active || active.timer || active.cancelled) return;
    const wait = Math.max(0, SYNC_INTERVAL_MS - (performance.now() - active.lastSent));
    active.timer = setTimeout(flush, wait);
  }, [flush]);

  /** pointerdown: create the item with push(). Shapes start with two equal points. */
  const startStroke = useCallback(
    ({ tool, color, size }, point) => {
      const points = SHAPE_TOOLS.has(tool) ? [point, { ...point }] : [point];
      const stroke = { userId, tool, color, size, points, createdAt: Date.now() };
      redoStackRef.current = []; // a new action makes the old redo history invalid
      createItem(stroke, { activate: true });
    },
    [userId, createItem],
  );

  /** pointermove (pen/eraser): add points locally right away, sync at most every 40ms. */
  const appendPoints = useCallback(
    (points) => {
      const active = activeRef.current;
      if (!active || points.length === 0) return;
      active.stroke.points.push(...points);
      notify();
      scheduleFlush();
    },
    [notify, scheduleFlush],
  );

  /** pointermove (shapes): move the end point. */
  const setShapeEnd = useCallback(
    (point) => {
      const active = activeRef.current;
      if (!active) return;
      active.stroke.points = [active.stroke.points[0], point];
      notify();
      scheduleFlush();
    },
    [notify, scheduleFlush],
  );

  /** pointerup: final update with every point (or discard a shape that is just a click). */
  const endStroke = useCallback(() => {
    const active = activeRef.current;
    if (!active) return;
    const { stroke } = active;
    if (SHAPE_TOOLS.has(stroke.tool)) {
      const [a, b] = stroke.points;
      if (Math.hypot(b.x - a.x, b.y - a.y) < MIN_SHAPE_SIZE) {
        if (active.timer) clearTimeout(active.timer);
        activeRef.current = null;
        removeItem(active.id);
        return;
      }
    }
    flush();
    activeRef.current = null;
  }, [flush, removeItem]);

  /** Adds a finished item in one write (used by the text tool). */
  const addItem = useCallback(
    (item) => {
      redoStackRef.current = [];
      createItem({ ...item, userId, createdAt: Date.now() });
    },
    [userId, createItem],
  );

  /** Removes this user's most recent item. Returns false if there is nothing to undo. */
  const undo = useCallback(() => {
    if (activeRef.current) return false;
    let lastId = null;
    for (const [id, stroke] of strokesRef.current) {
      if (stroke.userId === userId) lastId = id;
    }
    if (!lastId) return false;
    redoStackRef.current.push(strokesRef.current.get(lastId));
    removeItem(lastId);
    return true;
  }, [userId, removeItem]);

  /** Brings back the last undone item (as a new item, so it lands on top for everyone). */
  const redo = useCallback(() => {
    if (activeRef.current) return false;
    const item = redoStackRef.current.pop();
    if (!item) return false;
    createItem({ ...item, createdAt: Date.now() });
    return true;
  }, [createItem]);

  /** Deletes every item for everyone. */
  const clear = useCallback(() => {
    strokesRef.current.clear();
    redoStackRef.current = [];
    if (activeRef.current) activeRef.current.cancelled = true;
    notify();
    if (!db) return;
    remove(ref(db, strokesPath)).catch(console.error);
    set(ref(db, `boards/${roomId}/meta/lastClear`), {
      userId,
      name: nameRef.current || 'Someone',
      at: serverTimestamp(),
    }).catch(console.error);
  }, [roomId, userId, strokesPath, notify]);

  return useMemo(
    () => ({
      strokesRef,
      subscribe,
      startStroke,
      appendPoints,
      setShapeEnd,
      endStroke,
      addItem,
      undo,
      redo,
      clear,
      loading,
    }),
    [subscribe, startStroke, appendPoints, setShapeEnd, endStroke, addItem, undo, redo, clear, loading],
  );
}
