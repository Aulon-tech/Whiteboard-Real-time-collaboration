// Whiteboard screen: wires the canvas, toolbar, top bar, Firebase sync and presence together.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { WifiOff } from 'lucide-react';
import Canvas from '../components/Canvas.jsx';
import Toolbar, { COLORS } from '../components/Toolbar.jsx';
import TopBar from '../components/TopBar.jsx';
import Modal from '../components/Modal.jsx';
import { useToast } from '../components/Toast.jsx';
import { useBoard } from '../hooks/useBoard.js';
import { usePresence } from '../hooks/usePresence.js';
import { isFirebaseConfigured } from '../firebase.js';
import { exportBoardPNG } from '../utils/draw.js';
import { colorFromId, getStoredName, getUserId, isValidRoomId, setStoredName } from '../utils/id.js';

export default function Board() {
  const { roomId = '' } = useParams();
  const normalized = roomId.toUpperCase();
  if (!isValidRoomId(normalized)) return <Navigate to="/" replace />;
  if (normalized !== roomId) return <Navigate to={`/board/${normalized}`} replace />;
  // key → switching rooms fully resets every hook and listener.
  return <BoardRoom key={normalized} roomId={normalized} />;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Fallback for browsers/contexts without the async clipboard API.
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    document.execCommand('copy');
    area.remove();
  }
}

function BoardRoom({ roomId }) {
  const toast = useToast();
  const navigate = useNavigate();
  const userId = useMemo(getUserId, []);
  const userColor = useMemo(() => colorFromId(userId), [userId]);
  const [name, setName] = useState(getStoredName);
  const [draftName, setDraftName] = useState('');

  const [tool, setTool] = useState('pen');
  const [color, setColor] = useState(COLORS[0].value);
  const [size, setSize] = useState(6);
  const [confirmClear, setConfirmClear] = useState(false);

  const board = useBoard(roomId, {
    userId,
    userName: name,
    onRemoteClear: (who) => toast(`${who} cleared the board`, { type: 'clear' }),
  });

  const user = useMemo(() => ({ id: userId, name, color: userColor }), [userId, name, userColor]);
  const users = usePresence(roomId, user, {
    onUserJoined: (u) => toast(`${u.name} joined`, { type: 'join' }),
  });

  useEffect(() => {
    document.title = `Board ${roomId} — Whiteboard`;
  }, [roomId]);

  const handleUndo = useCallback(() => {
    if (!board.undo()) toast('Nothing to undo', { type: 'info', duration: 1600 });
  }, [board, toast]);

  const handleCopyLink = useCallback(async () => {
    await copyText(`${window.location.origin}/board/${roomId}`);
    toast('Link copied', { type: 'success' });
  }, [roomId, toast]);

  const handleExport = useCallback(async () => {
    try {
      await exportBoardPNG(board.strokesRef.current.values(), `whiteboard-${roomId}.png`);
      toast('Board exported as PNG', { type: 'success' });
    } catch (error) {
      console.error(error);
      toast('Export failed', { type: 'info' });
    }
  }, [board, roomId, toast]);

  const handleClear = () => {
    board.clear();
    setConfirmClear(false);
    toast('Board cleared', { type: 'clear' });
  };

  // Keyboard shortcuts: P = pen, E = eraser, Ctrl/Cmd+Z = undo.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (confirmClear || !name) return;
      const target = e.target;
      const typing =
        target instanceof HTMLElement &&
        (target.isContentEditable || (target.matches('input, textarea') && target.type !== 'range'));
      if (typing) return;

      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && key === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (key === 'p') setTool('pen');
      if (key === 'e') setTool('eraser');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmClear, name, handleUndo]);

  const submitName = (e) => {
    e.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed) return;
    setStoredName(trimmed);
    setName(trimmed);
  };

  return (
    <div className="board-page">
      <TopBar roomId={roomId} users={users} currentUserId={userId} onCopyLink={handleCopyLink} />

      {!isFirebaseConfigured && (
        <div className="notice" role="note">
          <WifiOff size={14} aria-hidden="true" />
          <span>
            Local mode — add your Firebase config to <code>.env</code> to sync in real time.
          </span>
        </div>
      )}

      <Canvas board={board} tool={tool} color={color} size={size} />

      {board.loading && (
        <div className="board-loading" role="status">
          <span className="spinner" aria-hidden="true" />
          Loading board…
        </div>
      )}

      <Toolbar
        tool={tool}
        onToolChange={setTool}
        color={color}
        onColorChange={setColor}
        size={size}
        onSizeChange={setSize}
        onUndo={handleUndo}
        onClear={() => setConfirmClear(true)}
        onExport={handleExport}
      />

      <Modal
        open={confirmClear}
        title="Clear the board?"
        description="This removes every drawing for everyone in this room. It can’t be undone."
        onClose={() => setConfirmClear(false)}
      >
        <div className="modal-actions">
          <button type="button" className="btn btn-secondary" onClick={() => setConfirmClear(false)} data-autofocus>
            Cancel
          </button>
          <button type="button" className="btn btn-danger" onClick={handleClear}>
            Clear board
          </button>
        </div>
      </Modal>

      <Modal
        open={!name}
        title="Join this board"
        description={`You were invited to room ${roomId}. Choose a name so others know who is drawing.`}
      >
        <form onSubmit={submitName} className="modal-form">
          <label htmlFor="join-name" className="field-label">
            Your name
          </label>
          <input
            id="join-name"
            className="input"
            type="text"
            placeholder="e.g. Arta"
            maxLength={24}
            autoComplete="nickname"
            value={draftName}
            onChange={(e) => setDraftName(e.target.value)}
            data-autofocus
          />
          <div className="modal-actions">
            <button type="button" className="btn btn-secondary" onClick={() => navigate('/')}>
              Back home
            </button>
            <button type="submit" className="btn btn-primary" disabled={!draftName.trim()}>
              Join board
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
