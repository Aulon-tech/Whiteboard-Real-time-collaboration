// Firebase sync for the strokes of one board.
//
// Strokes live in a Map inside a ref (not React state) so drawing never re-renders React.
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

const SYNC_INTERVAL_MS = 40; // how often a stroke in progress is sent to Firebase

/** Firebase may return arrays as objects ({0:…,1:…}); always give back an array. */
function normalizeStroke(value) {
  const points = Array.isArray(value.points) ? value.points : Object.values(value.points ?? {});
  return { ...value, points: points.filter(Boolean) };
}

export function useBoard(roomId, { userId, userName, onRemoteClear }) {
  const strokesRef = useRef(new Map()); // strokeId -> stroke, in drawing order
  const listenersRef = useRef(new Set());
  const activeRef = useRef(null); // the stroke this user is drawing right now
  const nameRef = useRef(userName);
  const remoteClearRef = useRef(onRemoteClear);
  const [loading, setLoading] = useState(Boolean(db));

  nameRef.current = userName;
  remoteClearRef.current = onRemoteClear;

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
    notify();
    if (!db) return undefined;

    setLoading(true);
    const strokesDbRef = ref(db, `boards/${roomId}/strokes`);
    const metaDbRef = ref(db, `boards/${roomId}/meta/lastClear`);
    // Our own stroke in progress is ahead of what Firebase echoes back, so ignore its echoes.
    const isOwnActive = (key) => activeRef.current?.id === key;

    const upsert = (snap) => {
      if (isOwnActive(snap.key)) return;
      strokesRef.current.set(snap.key, normalizeStroke(snap.val()));
      notify();
    };

    let firstMeta = true;
    const unsubscribers = [
      // onChildAdded first fires once for every existing stroke → the board loads its history.
      onChildAdded(strokesDbRef, upsert),
      // Fires ~every 40ms while someone is drawing → live strokes.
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
        if (info && info.userId !== userId) remoteClearRef.current?.(info.name || 'Someone');
      }),
    ];

    return () => {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
      if (activeRef.current?.timer) clearTimeout(activeRef.current.timer);
      activeRef.current = null;
    };
  }, [roomId, userId, notify]);

  // --- Writing strokes ----------------------------------------------------------------
  const strokePath = useCallback((id) => `boards/${roomId}/strokes/${id}`, [roomId]);

  /** Sends the current points of the active stroke to Firebase. */
  const flush = useCallback(() => {
    const active = activeRef.current;
    if (!active) return;
    if (active.timer) clearTimeout(active.timer);
    active.timer = null;
    if (!db || active.cancelled) return;
    active.lastSent = performance.now();
    update(ref(db, strokePath(active.id)), { points: active.stroke.points.slice() }).catch(
      console.error,
    );
  }, [strokePath]);

  /** pointerdown: create the stroke with push(). */
  const startStroke = useCallback(
    ({ tool, color, size }, point) => {
      const newRef = db ? push(ref(db, `boards/${roomId}/strokes`)) : null;
      const id = newRef ? newRef.key : `local_${randomString(10)}`;
      const stroke = { userId, tool, color, size, points: [point], createdAt: Date.now() };

      activeRef.current = { id, stroke, timer: null, lastSent: performance.now(), cancelled: false };
      strokesRef.current.set(id, stroke);
      notify();

      if (newRef) {
        set(newRef, { ...stroke, points: [point], createdAt: serverTimestamp() }).catch(console.error);
      }
    },
    [roomId, userId, notify],
  );

  /** pointermove: add points locally right away, sync to Firebase at most every 40ms. */
  const appendPoints = useCallback(
    (points) => {
      const active = activeRef.current;
      if (!active || points.length === 0) return;
      active.stroke.points.push(...points);
      notify();

      if (!db || active.timer || active.cancelled) return;
      const wait = Math.max(0, SYNC_INTERVAL_MS - (performance.now() - active.lastSent));
      active.timer = setTimeout(flush, wait);
    },
    [notify, flush],
  );

  /** pointerup: final update with every point. */
  const endStroke = useCallback(() => {
    if (!activeRef.current) return;
    flush();
    activeRef.current = null;
  }, [flush]);

  /** Removes this user's most recent stroke. Returns false if there is nothing to undo. */
  const undo = useCallback(() => {
    if (activeRef.current) return false;
    let lastId = null;
    for (const [id, stroke] of strokesRef.current) {
      if (stroke.userId === userId) lastId = id;
    }
    if (!lastId) return false;
    strokesRef.current.delete(lastId);
    notify();
    if (db && !lastId.startsWith('local_')) remove(ref(db, strokePath(lastId))).catch(console.error);
    return true;
  }, [userId, notify, strokePath]);

  /** Deletes every stroke for everyone. */
  const clear = useCallback(() => {
    strokesRef.current.clear();
    if (activeRef.current) activeRef.current.cancelled = true;
    notify();
    if (!db) return;
    remove(ref(db, `boards/${roomId}/strokes`)).catch(console.error);
    set(ref(db, `boards/${roomId}/meta/lastClear`), {
      userId,
      name: nameRef.current || 'Someone',
      at: serverTimestamp(),
    }).catch(console.error);
  }, [roomId, userId, notify]);

  return useMemo(
    () => ({ strokesRef, subscribe, startStroke, appendPoints, endStroke, undo, clear, loading }),
    [subscribe, startStroke, appendPoints, endStroke, undo, clear, loading],
  );
}
