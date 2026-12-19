import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import { getDatabase } from 'firebase/database';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  databaseURL: import.meta.env.VITE_FIREBASE_DATABASE_URL,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.databaseURL &&
    !firebaseConfig.apiKey.startsWith('your-'),
);

let db = null;
let authReady = Promise.resolve(true);

if (isFirebaseConfigured) {
  const app = initializeApp(firebaseConfig);
  const auth = getAuth(app);
  db = getDatabase(app);
  authReady = signInAnonymously(auth)
    .then(() => true)
    .catch((error) => {
      console.error('[whiteboard] Firebase anonymous sign-in failed.', error);
      return false;
    });
} else {
  console.warn(
    '[whiteboard] Firebase is not configured. Copy .env.example to .env and fill in your project values. Running in local-only mode.',
  );
}

export { authReady, db };
