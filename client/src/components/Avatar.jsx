// Avatar.jsx - a player's avatar: their photo, a preset icon, or the first letter of their name
// Author: Reachnid Group
// Centennial College - Fall 2026

// The size and shape come from `className` (e.g. rn-profile-icon in the nav bar, profile-avatar
// on the profile page, player-avatar on the leaderboard); this component only fills it in.

//=============================================================
//                          IMPORTS
//=============================================================

// import the preset icons & colours
import { AVATAR_ICONS, AVATAR_COLORS } from '../utils/avatars.js';

//=============================================================
//                         COMPONENT
//=============================================================

// <Avatar name="Darryn" avatar={{ icon, color, photo }} className="player-avatar" />
// Decorative - the player's name is always shown beside it - so it is hidden from screen readers.
const Avatar = ({ name, avatar, className = '' }) => {
  const { icon, color, photo } = avatar || {};
  const background = AVATAR_COLORS[color]?.background;

  return (
    <span
      className={`avatar ${photo ? 'avatar-photo' : ''} ${className}`}
      style={background && !photo ? { background } : undefined}
      aria-hidden="true"
    >
      {photo ? (
        <img src={photo} alt="" loading="lazy" />
      ) : AVATAR_ICONS[icon] ? (
        <span className="avatar-icon">{AVATAR_ICONS[icon].emoji}</span>
      ) : (
        (name || '?')[0]
      )}
    </span>
  );
};

//=============================================================
//                          EXPORTS
//=============================================================

export default Avatar;
