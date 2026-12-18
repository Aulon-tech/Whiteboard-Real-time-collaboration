// Landing page: pick a display name, create a new board or join one by code/link.
import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Plus, PenTool } from 'lucide-react';
import {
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

  const handleJoin = (event) => {
    event.preventDefault();
    const roomId = normalizeRoomCode(code);
    if (!isValidRoomId(roomId)) {
      setCodeError('A room code has 6 letters or numbers.');
      return;
    }
    if (ensureName()) navigate(`/board/${roomId}`);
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
            placeholder="Room code"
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
