// admin_controller.js - admin-only moderation of users, scores and matches
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

import mongoose from 'mongoose';
import User from '../models/user_model.js';
import Score from '../models/score_model.js';
import Match from '../models/match_model.js';

//=============================================================
//                      REQUEST HANDLERS
//=============================================================

// DELETE a user, their scores and all their matches (including active matches)
export const deleteUser = async (req, res) => {
  const { id } = req.params;
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(404).json({ error: 'User not found' });
  }

  // never remove the last admin, or nobody could reach the admin pages
  const target = await User.findById(id);
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.role === 'admin' && (await User.countDocuments({ role: 'admin' })) <= 1) {
    return res.status(409).json({ error: 'Cannot delete the last admin' });
  }

  // remove the account first, so it cannot log in again
  const user = await User.findByIdAndDelete(id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  // matches are deleted rather than changing seat numbers or awarding an invented result
  await Promise.all([Score.deleteMany({ user: id }), Match.deleteMany({ players: id })]);
  res.status(204).end();
};

// DELETE a score; the leaderboard reflects the remaining scores
export const deleteScore = async (req, res) => {
  const { id } = req.params;
  const score = mongoose.isObjectIdOrHexString(id) ? await Score.findByIdAndDelete(id) : null;
  if (!score) return res.status(404).json({ error: 'Score not found' });
  res.status(204).end();
};

// DELETE a match, regardless of its status or who created it
export const deleteMatch = async (req, res) => {
  const { id } = req.params;
  const match = mongoose.isObjectIdOrHexString(id) ? await Match.findByIdAndDelete(id) : null;
  if (!match) return res.status(404).json({ error: 'Match not found' });
  res.status(204).end();
};
