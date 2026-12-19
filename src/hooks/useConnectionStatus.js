import { useEffect, useState } from 'react';
import { onValue, ref } from 'firebase/database';
import { db } from '../firebase.js';

// Firebase's .info/connected reports whether this client is currently connected.
// Realtime Database queues local writes while disconnected and sends them on reconnect.
export function useConnectionStatus() {
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    if (!db) return undefined;
    const unsubscribe = onValue(
      ref(db, '.info/connected'),
      (snapshot) => setConnected(snapshot.val() === true),
      () => setConnected(false),
    );
    return unsubscribe;
  }, []);

  return connected;
}
