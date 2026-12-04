// admin_controller.js - admin-only moderation of users, scores and matches
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

import mongoose from 'mongoose';
import { removeUser, sendRemoveError, profile } from '../utils/user_service.js';
import User from '../models/user_model.js';
import Score from '../models/score_model.js';
import Match from '../models/match_model.js';

//=============================================================
//                      REQUEST HANDLERS
//=============================================================

// DELETE a user, their scores and all their matches (including active matches)
export const deleteUser = async (req, res) => {
  const { id } = req.params;
  const result = await removeUser(id);
  if (result !== 'deleted') return sendRemoveError(res, result);
  res.status(204).end();
};

// PATCH a user's role - body { role: 'user' | 'admin' }; the last admin can't be demoted
export const updateUserRole = async (req, res) => {
  const { id } = req.params;
  const { role } = req.body || {};
  if (role !== 'user' && role !== 'admin') {
    return res.status(400).json({ error: "Role must be 'user' or 'admin'" });
  }
  const target = mongoose.isObjectIdOrHexString(id) ? await User.findById(id) : null;
  if (!target) return res.status(404).json({ error: 'User not found' });
  if (target.role === 'admin' && role === 'user' && (await User.countDocuments({ role: 'admin' })) <= 1) {
    return res.status(409).json({ error: 'Cannot demote the last admin' });
  }
  const user = await User.findByIdAndUpdate(id, { $set: { role } }, { new: true, runValidators: true });
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(profile(user));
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
