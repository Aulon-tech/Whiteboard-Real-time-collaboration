import { Navigate, Route, Routes } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Home from './pages/Home.jsx';
import Board from './pages/Board.jsx';
import { authReady, isFirebaseConfigured } from './firebase.js';

function AuthGate({ children }) {
  const [status, setStatus] = useState(isFirebaseConfigured ? 'loading' : 'ready');

  useEffect(() => {
    if (!isFirebaseConfigured) return;
    let active = true;
    authReady.then((ok) => {
      if (active) setStatus(ok ? 'ready' : 'error');
    });
    return () => { active = false; };
  }, []);

  if (status === 'loading') {
    return <main className="auth-state" role="status">Connecting securely to Firebase…</main>;
  }
  if (status === 'error') {
    return (
      <main className="auth-state" role="alert">
        <h1>Could not connect to Firebase</h1>
        <p>Check your internet connection and make sure Anonymous sign-in is enabled in Firebase Authentication, then reload.</p>
      </main>
    );
  }
  return children;
}

export default function App() {
  return (
    <AuthGate>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/board/:roomId" element={<Board />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthGate>
  );
}
