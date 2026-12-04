// admin_controller.js - admin-only moderation of users, scores and matches
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

import mongoose from 'mongoose';
import { removeUser, sendRemoveError } from '../utils/user_service.js';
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
