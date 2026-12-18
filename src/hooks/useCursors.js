// Live cursors: every user writes their pointer position (in board coordinates) to
// boards/{roomId}/cursors/{userId}, throttled, and sees everyone else's cursor.
import { useCallback, useEffect, useRef, useState } from 'react';
import { onDisconnect, onValue, ref, remove, set } from 'firebase/database';
import { db } from '../firebase.js';

const CURSOR_INTERVAL_MS = 50; // ~20 updates per second is smooth enough for a cursor

export function useCursors(roomId, user) {
  const [cursors, setCursors] = useState({});
  const latestRef = useRef(null); // newest position not yet sent
  const timerRef = useRef(null);
  const lastSentRef = useRef(0);
  const visibleRef = useRef(false);
  const { id, name, color } = user;
  const cursorPath = `boards/${roomId}/cursors/${id}`;

  useEffect(() => {
    if (!db || !name) return undefined;
    const myRef = ref(db, cursorPath);
    const connectedRef = ref(db, '.info/connected');

    // Remove our cursor automatically if the connection drops.
    const unsubConnected = onValue(connectedRef, (snap) => {
      if (snap.val() === true) onDisconnect(myRef).remove().catch(console.error);
    });

    const unsubCursors = onValue(ref(db, `boards/${roomId}/cursors`), (snap) => {
      const all = snap.val() ?? {};
      delete all[id]; // never show our own cursor
      setCursors(all);
    });

    return () => {
      unsubConnected();
      unsubCursors();
      clearTimeout(timerRef.current);
      onDisconnect(myRef).cancel().catch(() => {});
      remove(myRef).catch(() => {});
    };
  }, [roomId, id, name, cursorPath]);

  const send = useCallback(() => {
    timerRef.current = null;
    const point = latestRef.current;
    if (!db || !point) return;
    lastSentRef.current = performance.now();
    set(ref(db, cursorPath), { x: point.x, y: point.y, name, color }).catch(console.error);
  }, [cursorPath, name, color]);

  /** Call on every pointer move over the board (board coordinates). */
  const moveCursor = useCallback(
    (point) => {
      if (!db || !name) return;
      latestRef.current = point;
      visibleRef.current = true;
      if (timerRef.current) return;
      const wait = Math.max(0, CURSOR_INTERVAL_MS - (performance.now() - lastSentRef.current));
      timerRef.current = setTimeout(send, wait);
    },
    [name, send],
  );

  /** Call when the pointer leaves the board. */
  const hideCursor = useCallback(() => {
    if (!db || !visibleRef.current) return;
    visibleRef.current = false;
    latestRef.current = null;
    clearTimeout(timerRef.current);
    timerRef.current = null;
    remove(ref(db, cursorPath)).catch(() => {});
  }, [cursorPath]);

  return { cursors, moveCursor, hideCursor };
}
