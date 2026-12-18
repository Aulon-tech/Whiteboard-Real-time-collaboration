// Online presence: who is in the room right now.
// Each user writes boards/{roomId}/users/{userId}; onDisconnect().remove() makes Firebase
// delete that entry automatically when the tab closes or the connection drops.
import { useEffect, useRef, useState } from 'react';
import { onDisconnect, onValue, ref, remove, serverTimestamp, set } from 'firebase/database';
import { db } from '../firebase.js';

export function usePresence(roomId, user, { onUserJoined } = {}) {
  const [users, setUsers] = useState([]);
  const joinedRef = useRef(onUserJoined);
  joinedRef.current = onUserJoined;

  const { id, name, color } = user;

  useEffect(() => {
    if (!name) return undefined; // wait until the user has picked a name

    if (!db) {
      // Local-only mode: just show ourselves.
      setUsers([{ id, name, color, joinedAt: Date.now() }]);
      return undefined;
    }

    const userRef = ref(db, `boards/${roomId}/users/${id}`);
    const usersRef = ref(db, `boards/${roomId}/users`);
    const connectedRef = ref(db, '.info/connected');

    // Re-register on every (re)connect, e.g. after a network drop.
    const unsubConnected = onValue(connectedRef, (snap) => {
      if (snap.val() !== true) return;
      onDisconnect(userRef)
        .remove()
        .then(() => set(userRef, { name, color, joinedAt: serverTimestamp() }))
        .catch(console.error);
    });

    let knownIds = null; // null until the first snapshot, so existing users don't trigger toasts
    const unsubUsers = onValue(usersRef, (snap) => {
      const list = Object.entries(snap.val() ?? {})
        .map(([userId, data]) => ({ id: userId, ...data }))
        .sort((a, b) => (a.joinedAt ?? 0) - (b.joinedAt ?? 0));

      if (knownIds) {
        list.forEach((u) => {
          if (u.id !== id && !knownIds.has(u.id)) joinedRef.current?.(u);
        });
      }
      knownIds = new Set(list.map((u) => u.id));
      setUsers(list);
    });

    return () => {
      unsubConnected();
      unsubUsers();
      onDisconnect(userRef).cancel().catch(() => {});
      remove(userRef).catch(() => {});
    };
  }, [roomId, id, name, color]);

  return users;
}
