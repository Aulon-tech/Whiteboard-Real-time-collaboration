// Landing page: pick a display name, create a new board or join one by code/link.
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { isFirebaseConfigured } from '../firebase.js';
import { ArrowRight, LockKeyhole, Plus, PenTool } from 'lucide-react';
import {
  createInviteKey,
  createRoomId,
  getStoredName,
  isValidRoomId,
  normalizeRoomCode,
  setStoredName,
} from '../utils/id.js';

export default function Home() {
  const navigate = useNavigate();
  const nameInputRef = useRef(null);
  const [name, setName] = useState(getStoredName);
  const [code, setCode] = useState('');
  const [nameError, setNameError] = useState('');
  const [codeError, setCodeError] = useState('');

  // Saves the name; returns false (and focuses the field) when it is empty.
  const ensureName = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('Please enter your name first.');
      nameInputRef.current?.focus();
      return false;
    }
    setStoredName(trimmed);
    return true;
  };

  const handleCreate = () => {
    if (ensureName()) navigate(`/board/${createRoomId()}`);
  };

  const handleCreateInviteOnly = () => {
    if (!ensureName()) return;
    const roomId = createRoomId();
    const inviteKey = createInviteKey();
    navigate('/board/' + roomId + '?invite=' + inviteKey);
  };

  const handleJoin = (event) => {
    event.preventDefault();
    let roomId = normalizeRoomCode(code);
    let inviteKey = null;
    try {
      const pastedLink = new URL(code);
      const match = pastedLink.pathname.match(/\/board\/([A-Za-z0-9]+)/);
      if (match) {
        roomId = match[1].toUpperCase();
        inviteKey = pastedLink.searchParams.get('invite');
      }
    } catch {
      // Plain room code; keep the current join flow.
    }
    if (!isValidRoomId(roomId) || (inviteKey && !/^[a-f0-9]{32}$/.test(inviteKey))) {
      setCodeError('Enter a valid 6-character room code or paste the full invite link.');
      return;
    }
    if (ensureName()) navigate('/board/' + roomId + (inviteKey ? '?invite=' + inviteKey : ''));
  };

  return (
    <main className="home">
      <div className="home-glow home-glow-1" aria-hidden="true" />
      <div className="home-glow home-glow-2" aria-hidden="true" />

      <section className="home-card" aria-labelledby="home-title">
        <div className="home-logo" aria-hidden="true">
          <PenTool size={24} strokeWidth={2.25} />
        </div>
        <h1 id="home-title" className="home-title">
          Collaborative Whiteboard
        </h1>
        <p className="home-subtitle">Sketch, brainstorm and explain ideas together — in real time.</p>

        <div className="field">
          <label htmlFor="display-name" className="field-label">
            Your name
          </label>
          <input
            ref={nameInputRef}
            id="display-name"
            className={`input${nameError ? ' has-error' : ''}`}
            type="text"
            placeholder="e.g. Arta"
            autoComplete="nickname"
            maxLength={24}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError('');
            }}
            onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            aria-invalid={Boolean(nameError)}
            aria-describedby={nameError ? 'name-error' : undefined}
          />
          {nameError && (
            <p id="name-error" className="field-error" role="alert">
              {nameError}
            </p>
          )}
        </div>

        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={handleCreate}>
          <Plus size={18} aria-hidden="true" />
          Create new board
        </button>

        <button type="button" className="btn btn-secondary btn-lg btn-block invite-room-btn" onClick={handleCreateInviteOnly} disabled={!isFirebaseConfigured}>
          <LockKeyhole size={18} aria-hidden="true" />
          Create invite-only board
        </button>
        <p className="invite-room-help">{isFirebaseConfigured ? 'Only people with the invite link can open this board. Existing room codes still work as before.' : 'Configure Firebase first to create a room that can be shared by invite link.'}</p>

        <div className="divider" role="separator">
          <span>or join an existing board</span>
        </div>

        <form className="join-form" onSubmit={handleJoin} noValidate>
          <label htmlFor="room-code" className="sr-only">
            Room code or invite link
          </label>
          <input
            id="room-code"
            className={`input input-code${codeError ? ' has-error' : ''}`}
            type="text"
            placeholder="Room code or invite link"
            autoComplete="off"
            spellCheck={false}
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              if (codeError) setCodeError('');
            }}
            aria-invalid={Boolean(codeError)}
            aria-describedby={codeError ? 'code-error' : undefined}
          />
          <button type="submit" className="btn btn-secondary btn-lg">
            Join
            <ArrowRight size={18} aria-hidden="true" />
          </button>
        </form>
        {codeError && (
          <p id="code-error" className="field-error" role="alert">
            {codeError}
          </p>
        )}
      </section>

      <p className="home-footer">React · Vite · Firebase Realtime Database</p>
    </main>
  );
}
