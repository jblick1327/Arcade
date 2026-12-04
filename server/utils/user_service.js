// user_service.js - shared account deletion and safe profile data
// Author: Reachnid Group
// Centennial College - Fall 2026

import mongoose from 'mongoose';
import User from '../models/user_model.js';
import Score from '../models/score_model.js';
import Match from '../models/match_model.js';

// Explicit allowlist: neither passwordHash nor nameLower is returned.
export const profile = (user) => ({
  id: String(user._id),
  name: user.name,
  role: user.role === 'admin' ? 'admin' : 'user',
  createdAt: user.createdAt,
});

// Used by both admin deletion and self-deletion. Standalone MongoDB in dev
// does not support transactions; an interrupted deletion may need cleanup.
export async function removeUser(id) {
  if (!mongoose.isObjectIdOrHexString(id)) return false;
  const user = await User.findByIdAndDelete(id);
  if (!user) return false;

  // Cancel every match involving the account, rather than moving seats or awarding a win.
  await Promise.all([Score.deleteMany({ user: id }), Match.deleteMany({ players: id })]);
  return true;
}
