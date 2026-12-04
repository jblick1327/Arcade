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

// Explicit allowlist: neither passwordHash nor nameLower is returned.
export const profile = (user) => ({
  id: String(user._id),
  name: user.name,
  role: user.role === 'admin' ? 'admin' : 'user',
  createdAt: user.createdAt,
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
