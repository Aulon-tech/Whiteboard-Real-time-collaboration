// Top bar: logo + board actions on the left; room code, copy link and avatars on the right.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Download, FileJson, Link2, LockKeyhole, PenTool, Trash2, Upload } from 'lucide-react';
import UserAvatars from './UserAvatars.jsx';
import { ToolButton } from './Toolbar.jsx';

export default function TopBar({ roomId, isInviteOnly, users, currentUserId, onCopyLink, onExport, onBackup, onImport, onClear }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);
  const importInput = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const handleCopy = async () => {
    await onCopyLink();
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  };

  return (
    <header className="topbar">
      <div className="topbar-section glass">
        <Link to="/" className="brand" aria-label="Whiteboard home">
          <span className="brand-mark" aria-hidden="true">
            <PenTool size={16} strokeWidth={2.5} />
          </span>
          <span className="brand-name">Whiteboard</span>
        </Link>
        <span className="topbar-divider" aria-hidden="true" />
        <ToolButton label="Export PNG" onClick={onExport} tooltipPos="bottom">
          <Download size={18} />
        </ToolButton>
        <ToolButton label="Download JSON backup" onClick={onBackup} tooltipPos="bottom">
          <FileJson size={18} />
        </ToolButton>
        <ToolButton label="Import JSON backup" onClick={() => importInput.current?.click()} tooltipPos="bottom">
          <Upload size={18} />
        </ToolButton>
        <input
          ref={importInput}
          type="file"
          accept="application/json,.json"
          className="sr-only"
          aria-label="Choose a whiteboard JSON backup"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) onImport(file);
            event.target.value = '';
          }}
        />
        <ToolButton label="Clear board" onClick={onClear} danger tooltipPos="bottom">
          <Trash2 size={18} />
        </ToolButton>
      </div>

      <div className="topbar-section glass">
        <span className="room-code" aria-label={`Room code ${roomId.split('').join(' ')}`}>
          {isInviteOnly ? <LockKeyhole size={14} aria-label="Invite-only room" /> : null}
          <span className="room-code-label">{isInviteOnly ? 'Invite only' : 'Room'}</span>
          <span className="room-code-value">{roomId}</span>
        </span>
        <button
          type="button"
          className={`btn btn-primary btn-sm copy-btn${copied ? ' is-copied' : ''}`}
          onClick={handleCopy}
          data-tooltip={isInviteOnly ? "Copy private invite link" : "Copy invite link"}
          data-tooltip-pos="bottom"
        >
          {copied ? <Check size={16} aria-hidden="true" /> : <Link2 size={16} aria-hidden="true" />}
          <span className="copy-btn-text">{copied ? 'Copied' : 'Copy link'}</span>
        </button>
        <span className="topbar-divider" aria-hidden="true" />
        <UserAvatars users={users} currentUserId={currentUserId} />
      </div>
    </header>
  );
}
