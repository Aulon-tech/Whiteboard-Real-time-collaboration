// Helpers for IDs, user identity (stored in localStorage) and avatar colours.

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I, O, 0, 1 → easy to read aloud
const ID_ALPHABET = 'abcdefghijklmnopqrstuvwxyz0123456789';
const USER_ID_KEY = 'whiteboard:userId';
const NAME_KEY = 'whiteboard:name';

/** Cryptographically random string of `length` characters from `alphabet`. */
export function randomString(length, alphabet = ID_ALPHABET) {
  const bytes = crypto.getRandomValues(new Uint8Array(length));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

/** New 6-character room code, e.g. "K7QF2M". */
export function createRoomId() {
  return randomString(6, ROOM_ALPHABET);
}

/** Long unguessable database key for invite-only rooms. */
export function createInviteKey() {
  return randomString(32, '0123456789abcdef');
}

/** Room codes are exactly 6 uppercase letters/digits (also safe as Firebase keys). */
export function isValidRoomId(id) {
  return /^[A-Z0-9]{6}$/.test(id);
}

/** Accepts a bare code ("k7qf2m") or a full invite link and returns the code. */
export function normalizeRoomCode(input) {
  const text = input.trim();
  const fromLink = text.match(/board\/([A-Za-z0-9]+)/);
  return (fromLink ? fromLink[1] : text).toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function safeStorage() {
  try {
    return window.localStorage;
  } catch {
    return null; // storage can be blocked (e.g. some privacy modes)
  }
}

/** Stable random user id for this browser. */
export function getUserId() {
  const storage = safeStorage();
  let id = storage?.getItem(USER_ID_KEY);
  if (!id) {
    id = `u_${randomString(12)}`;
    storage?.setItem(USER_ID_KEY, id);
  }
  return id;
}

export function getStoredName() {
  return safeStorage()?.getItem(NAME_KEY) ?? '';
}

export function setStoredName(name) {
  safeStorage()?.setItem(NAME_KEY, name.trim());
}

/** Deterministic, well-spread colour for a user id (white text stays readable on it). */
export function colorFromId(id) {
  let hash = 0;
  for (const ch of id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  // Golden-angle spacing spreads neighbouring hashes around the colour wheel.
  const hue = Math.round((hash * 137.508) % 360);
  return `hsl(${hue} 65% 42%)`;
}

/** "Ana Krasniqi" → "AK", "ana" → "AN". */
export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
