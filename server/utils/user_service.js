// user_service.js - shared account deletion and safe profile data
// Author: Reachnid Group
// Centennial College - Fall 2026

import mongoose from 'mongoose';
import User from '../models/user_model.js';
import Score from '../models/score_model.js';
import Match from '../models/match_model.js';

// Account rules shared by registration and profile updates.
// bcrypt only uses the first 72 bytes of a password, so longer ones are refused.
export const NAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
export const MIN_PASSWORD_LENGTH = 6;
export const MAX_PASSWORD_BYTES = 72;
export const BCRYPT_ROUNDS = 10;

export const validPassword = (password) =>
  typeof password === 'string' &&
  password.length >= MIN_PASSWORD_LENGTH &&
  Buffer.byteLength(password, 'utf8') <= MAX_PASSWORD_BYTES;

// Avatar choices - the client (utils/avatars.js) draws each id; keep the two lists in step.
export const AVATAR_ICONS = [
  'controller', 'joystick', 'alien', 'robot', 'ghost', 'dragon', 'rocket', 'crown',
  'fire', 'lightning', 'star', 'trophy', 'fox', 'cat', 'unicorn', 'skull',
];
export const AVATAR_COLORS = ['purple', 'blue', 'red', 'green', 'orange', 'pink', 'teal', 'gold'];

// Uploaded photos are shrunk in the browser first (to about 10 KB), so this is generous.
export const MAX_AVATAR_BYTES = 64 * 1024;

// The image type from the file's first bytes - never trust the type the browser claims.
// Only PNG, JPEG and WebP are accepted (no SVG, which can carry scripts).
export function imageType(bytes) {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'image/png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (bytes.length >= 12 && bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') {
    return 'image/webp';
  }
  return null;
}

// What the client needs to draw a user's avatar. `photo` is a URL whose ?v= changes with each
// upload, so it can be cached for good.
export const avatarOf = (user) => ({
  icon: user.avatarIcon ?? null,
  color: user.avatarColor ?? null,
  photo: user.avatarPhotoType ? `/api/users/${user._id}/avatar?v=${user.avatarVersion ?? 0}` : null,
});

// Explicit allowlist: neither passwordHash nor nameLower is returned.
export const profile = (user) => ({
  id: String(user._id),
  name: user.name,
  role: user.role === 'admin' ? 'admin' : 'user',
  createdAt: user.createdAt,
  avatar: avatarOf(user),
});

// Used by both admin deletion and self-deletion. Returns 'deleted', 'not-found'
// or 'last-admin' (the only admin is never removed, so the admin pages stay reachable).
// Standalone MongoDB in dev does not support transactions; an interrupted deletion may need cleanup.
export async function removeUser(id) {
  if (!mongoose.isObjectIdOrHexString(id)) return 'not-found';
  const target = await User.findById(id);
  if (!target) return 'not-found';
  if (target.role === 'admin' && (await User.countDocuments({ role: 'admin' })) <= 1) {
    return 'last-admin';
  }
  const user = await User.findByIdAndDelete(id);
  if (!user) return 'not-found';

  // Delete every match involving the account (finished ones too), rather than moving seats
  // or awarding a win. Opponents lose those results from their record.
  await Promise.all([Score.deleteMany({ user: id }), Match.deleteMany({ players: id })]);
  return 'deleted';
}

// Send the response for a removeUser result other than 'deleted'.
export function sendRemoveError(res, result) {
  if (result === 'last-admin') return res.status(409).json({ error: 'Cannot delete the last admin' });
  return res.status(404).json({ error: 'User not found' });
}
