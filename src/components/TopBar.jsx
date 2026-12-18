// Top bar: logo on the left; room code, copy-link button and online avatars on the right.
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Link2, PenTool } from 'lucide-react';
import UserAvatars from './UserAvatars.jsx';

export default function TopBar({ roomId, users, currentUserId, onCopyLink }) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const handleCopy = async () => {
    await onCopyLink();
    setCopied(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 2000);
  };

  return (
    <header className="topbar">
      <Link to="/" className="topbar-section glass brand" aria-label="Whiteboard home">
        <span className="brand-mark" aria-hidden="true">
          <PenTool size={16} strokeWidth={2.5} />
        </span>
        <span className="brand-name">Whiteboard</span>
      </Link>

      <div className="topbar-section glass">
        <span className="room-code" aria-label={`Room code ${roomId.split('').join(' ')}`}>
          <span className="room-code-label">Room</span>
          <span className="room-code-value">{roomId}</span>
        </span>
        <button
          type="button"
          className={`btn btn-primary btn-sm copy-btn${copied ? ' is-copied' : ''}`}
          onClick={handleCopy}
          data-tooltip="Copy invite link"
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
