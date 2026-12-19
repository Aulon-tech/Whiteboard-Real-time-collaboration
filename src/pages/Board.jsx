// Whiteboard screen: wires the canvas, toolbars, Firebase sync, presence and cursors together.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Redo2, Undo2, WifiOff } from 'lucide-react';
import Canvas from '../components/Canvas.jsx';
import Toolbar, { COLORS, TOOL_SHORTCUTS, ToolButton } from '../components/Toolbar.jsx';
import TopBar from '../components/TopBar.jsx';
import Modal from '../components/Modal.jsx';
import { useToast } from '../components/Toast.jsx';
import { useBoard } from '../hooks/useBoard.js';
import { usePresence } from '../hooks/usePresence.js';
import { useCursors } from '../hooks/useCursors.js';
import { useConnectionStatus } from '../hooks/useConnectionStatus.js';
import { isFirebaseConfigured } from '../firebase.js';
import { exportBoardPNG } from '../utils/draw.js';
import { colorFromId, getStoredName, getUserId, isValidRoomId, setStoredName } from '../utils/id.js';

export default function Board() {
  const { roomId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const inviteKey = searchParams.get('invite');
  const normalized = roomId.toUpperCase();
  if (!isValidRoomId(normalized) || (inviteKey && !/^[a-f0-9]{32}$/.test(inviteKey))) return <Navigate to="/" replace />;
  if (normalized !== roomId) return <Navigate to={`/board/${normalized}${inviteKey ? `?invite=${inviteKey}` : ''}`} replace />;
  // key → switching rooms fully resets every hook and listener.
  const roomKey = inviteKey || normalized;
  return <BoardRoom key={roomKey} roomId={normalized} roomKey={roomKey} inviteKey={inviteKey} />;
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

function BoardRoom({ roomId, roomKey, inviteKey }) {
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

  const board = useBoard(roomKey, {
    userId,
    userName: name,
    onRemoteClear: (who) => toast(`${who} cleared the board`, { type: 'clear' }),
  });

  const user = useMemo(() => ({ id: userId, name, color: userColor }), [userId, name, userColor]);
  const users = usePresence(roomKey, user, {
    onUserJoined: (u) => toast(`${u.name} joined`, { type: 'join' }),
  });
  const { cursors, moveCursor, hideCursor } = useCursors(roomKey, user);
  const connected = useConnectionStatus();

  useEffect(() => {
    document.title = `Board ${roomId} — Whiteboard`;
  }, [roomId]);

  const handleUndo = useCallback(() => {
    if (!board.undo()) toast('Nothing to undo', { type: 'info', duration: 1600 });
  }, [board, toast]);

  const handleRedo = useCallback(() => {
    if (!board.redo()) toast('Nothing to redo', { type: 'info', duration: 1600 });
  }, [board, toast]);

  const handleCopyLink = useCallback(async () => {
    await copyText(`${window.location.origin}/board/${roomId}${inviteKey ? `?invite=${inviteKey}` : ''}`);
    toast('Link copied', { type: 'success' });
  }, [roomId, inviteKey, toast]);

  const handleExport = useCallback(async () => {
    try {
      await exportBoardPNG(board.strokesRef.current.values(), `whiteboard-${roomId}.png`);
      toast('Board exported as PNG', { type: 'success' });
    } catch (error) {
      console.error(error);
      toast('Export failed', { type: 'info' });
    }
  }, [board, roomId, toast]);

  const handleBackup = useCallback(() => {
    if (board.loading) {
      toast('Wait for the board to finish loading before making a backup.', { type: 'info' });
      return;
    }
    const backup = {
      format: 'whiteboard-backup',
      version: 1,
      roomId,
      exportedAt: new Date().toISOString(),
      strokes: Array.from(board.strokesRef.current.values()),
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `whiteboard-${roomId}.json`;
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('JSON backup downloaded', { type: 'success' });
  }, [board, roomId, toast]);

  const handleImport = useCallback(async (file) => {
    try {
      if (board.loading) throw new Error('Wait for the board to finish loading before importing.');
      if (file.size > 5 * 1024 * 1024) throw new Error('The backup file must be smaller than 5 MB.');
      const data = JSON.parse(await file.text());
      const validTools = new Set(['pen', 'eraser', 'line', 'arrow', 'rect', 'ellipse', 'text']);
      if (data?.format !== 'whiteboard-backup' || data.version !== 1 || !Array.isArray(data.strokes) || data.strokes.length > 5000) {
        throw new Error('This is not a supported whiteboard backup.');
      }
      const items = data.strokes.map((item) => {
        const points = Array.isArray(item.points) ? item.points : [];
        if (!validTools.has(item.tool) || !/^#[0-9a-f]{6}$/i.test(item.color) ||
            !Number.isFinite(item.size) || item.size < 1 || item.size > 40 ||
            points.length < 1 || points.length > 10000 ||
            points.some((point) => !Number.isFinite(point.x) || !Number.isFinite(point.y)) ||
            (item.tool === 'text' && (typeof item.text !== 'string' || item.text.length > 500))) {
          throw new Error('The backup contains invalid drawing data.');
        }
        return { tool: item.tool, color: item.color, size: item.size, points, ...(item.tool === 'text' ? { text: item.text } : {}) };
      });
      items.forEach((item) => board.addItem(item));
      toast(`Imported ${items.length} drawings (added to this board)`, { type: 'success' });
    } catch (error) {
      toast(error.message || 'Could not import this backup', { type: 'info' });
    }
  }, [board, toast]);

  const handleClear = () => {
    board.clear();
    setConfirmClear(false);
    toast('Board cleared', { type: 'clear' });
  };

  // Keyboard shortcuts: tool letters (P, E, L, A, R, O, T), Ctrl+Z undo, Ctrl+Y / Ctrl+Shift+Z redo.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (confirmClear || !name) return;
      const target = e.target;
      const typing =
        target instanceof HTMLElement &&
        (target.isContentEditable || (target.matches('input, textarea') && target.type !== 'range'));
      if (typing) return;

      const key = e.key.toLowerCase();
      if (e.ctrlKey || e.metaKey) {
        if ((key === 'z' && e.shiftKey) || key === 'y') {
          e.preventDefault();
          handleRedo();
        } else if (key === 'z') {
          e.preventDefault();
          handleUndo();
        }
        return;
      }
      if (e.altKey) return;
      if (TOOL_SHORTCUTS[key]) setTool(TOOL_SHORTCUTS[key]);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmClear, name, handleUndo, handleRedo]);

  const submitName = (e) => {
    e.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed) return;
    setStoredName(trimmed);
    setName(trimmed);
  };

  return (
    <div className="board-page">
      <TopBar
        roomId={roomId}
        isInviteOnly={Boolean(inviteKey)}
        users={users}
        currentUserId={userId}
        onCopyLink={handleCopyLink}
        onExport={handleExport}
        onBackup={handleBackup}
        onImport={handleImport}
        onClear={() => setConfirmClear(true)}
      />

      {!isFirebaseConfigured ? (
        <div className="notice" role="note">
          <WifiOff size={14} aria-hidden="true" />
          <span>Local mode — add your Firebase config to <code>.env</code> to sync in real time.</span>
        </div>
      ) : !connected ? (
        <div className="notice" role="status">
          <WifiOff size={14} aria-hidden="true" />
          <span>Reconnecting — changes stay queued in this tab and sync when the connection returns.</span>
        </div>
      ) : null}

      <Canvas
        board={board}
        tool={tool}
        color={color}
        size={size}
        cursors={cursors}
        onCursorMove={moveCursor}
        onCursorLeave={hideCursor}
      />

      {board.loading && (
        <div className="board-loading" role="status">
          <span className="spinner" aria-hidden="true" />
          Loading board…
        </div>
      )}

      <div className="history-controls glass" role="group" aria-label="History">
        <ToolButton label="Undo" shortcut="Ctrl+Z" onClick={handleUndo}>
          <Undo2 size={18} />
        </ToolButton>
        <ToolButton label="Redo" shortcut="Ctrl+Y" onClick={handleRedo}>
          <Redo2 size={18} />
        </ToolButton>
      </div>

      <Toolbar
        tool={tool}
        onToolChange={setTool}
        color={color}
        onColorChange={setColor}
        size={size}
        onSizeChange={setSize}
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
