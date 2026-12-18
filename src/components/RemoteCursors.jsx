// Other users' cursors (arrow + name label), positioned in board coordinates × scale.
export default function RemoteCursors({ cursors, scale }) {
  return (
    <div className="remote-cursors" aria-hidden="true">
      {Object.entries(cursors).map(([userId, cursor]) => (
        <div
          key={userId}
          className="remote-cursor"
          style={{ transform: `translate(${cursor.x * scale}px, ${cursor.y * scale}px)` }}
        >
          <svg width="18" height="18" viewBox="0 0 18 18" className="remote-cursor-arrow">
            <path
              d="M2 1.5 L16 8.2 L9.4 9.6 L6.6 16 Z"
              fill={cursor.color}
              stroke="#fff"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
          <span className="remote-cursor-label" style={{ background: cursor.color }}>
            {cursor.name}
          </span>
        </div>
      ))}
    </div>
  );
}
