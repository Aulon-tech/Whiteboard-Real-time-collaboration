// Stacked avatars (initials + user colour) of everyone online in the room.
import { getInitials } from '../utils/id.js';

const MAX_SHOWN = 4;

export default function UserAvatars({ users, currentUserId }) {
  const shown = users.slice(0, MAX_SHOWN);
  const hidden = users.length - shown.length;
  const label = `${users.length} ${users.length === 1 ? 'person' : 'people'} online: ${users
    .map((u) => (u.id === currentUserId ? `${u.name} (you)` : u.name))
    .join(', ')}`;

  return (
    <div className="avatars" role="group" aria-label={label}>
      <div className="avatar-stack">
        {shown.map((user) => {
          const isMe = user.id === currentUserId;
          const name = isMe ? `${user.name} (you)` : user.name;
          return (
            <span
              key={user.id}
              className={`avatar${isMe ? ' avatar-me' : ''}`}
              style={{ background: user.color }}
              data-tooltip={name}
              data-tooltip-pos="bottom"
              aria-hidden="true"
            >
              {getInitials(user.name)}
            </span>
          );
        })}
        {hidden > 0 && (
          <span
            className="avatar avatar-more"
            data-tooltip={users
              .slice(MAX_SHOWN)
              .map((u) => u.name)
              .join(', ')}
            data-tooltip-pos="bottom"
            aria-hidden="true"
          >
            +{hidden}
          </span>
        )}
      </div>
      <span className="online-count" aria-hidden="true">
        <span className="online-dot" />
        {users.length}
      </span>
    </div>
  );
}
