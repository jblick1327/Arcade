// avatars.js - the preset avatar icons and colours players can pick on their profile
// Author: Reachnid Group
// Centennial College - Fall 2026

// The ids must match AVATAR_ICONS / AVATAR_COLORS in server/utils/user_service.js, which
// checks every choice before saving it.

//=============================================================
//                          EXPORTS
//=============================================================

// icon id -> the emoji drawn & a name for screen readers
export const AVATAR_ICONS = {
  controller: { emoji: '🎮', label: 'Game controller' },
  joystick: { emoji: '🕹️', label: 'Joystick' },
  alien: { emoji: '👾', label: 'Space invader' },
  robot: { emoji: '🤖', label: 'Robot' },
  ghost: { emoji: '👻', label: 'Ghost' },
  dragon: { emoji: '🐉', label: 'Dragon' },
  rocket: { emoji: '🚀', label: 'Rocket' },
  crown: { emoji: '👑', label: 'Crown' },
  fire: { emoji: '🔥', label: 'Fire' },
  lightning: { emoji: '⚡', label: 'Lightning' },
  star: { emoji: '⭐', label: 'Star' },
  trophy: { emoji: '🏆', label: 'Trophy' },
  fox: { emoji: '🦊', label: 'Fox' },
  cat: { emoji: '🐱', label: 'Cat' },
  unicorn: { emoji: '🦄', label: 'Unicorn' },
  skull: { emoji: '💀', label: 'Skull' },
};

// colour id -> background. These are inline styles, so they stay the same whatever theme colour
// the viewer picked; "no colour" (null) uses the CSS default, which follows the theme colour.
export const AVATAR_COLORS = {
  purple: { label: 'Purple', background: 'linear-gradient(145deg, #b79cff, #7448dc)' },
  blue: { label: 'Blue', background: 'linear-gradient(145deg, #7cc0ff, #1f6fe0)' },
  red: { label: 'Red', background: 'linear-gradient(145deg, #ff8f8f, #d42f3a)' },
  green: { label: 'Green', background: 'linear-gradient(145deg, #7fe0a5, #16935a)' },
  orange: { label: 'Orange', background: 'linear-gradient(145deg, #ffbb73, #e0661b)' },
  pink: { label: 'Pink', background: 'linear-gradient(145deg, #ff9fd2, #d63f8c)' },
  teal: { label: 'Teal', background: 'linear-gradient(145deg, #6fe3dc, #12918d)' },
  gold: { label: 'Gold', background: 'linear-gradient(145deg, #ffe07a, #d39a0c)' },
};
