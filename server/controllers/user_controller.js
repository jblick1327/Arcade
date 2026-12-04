// user_controller.js - profile read, update and account deletion
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

import bcrypt from 'bcryptjs';
import User from '../models/user_model.js';
import Score from '../models/score_model.js';
import { profile, removeUser } from '../utils/user_service.js';

// Keep the same username, minimum password length and bcrypt cost as registration.
const NAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
const MIN_PASSWORD_LENGTH = 6;
const BCRYPT_ROUNDS = 10;

//=============================================================
//                      REQUEST HANDLERS
//=============================================================

export const getSelf = async (req, res) => {
  const user = await User.findById(req.userId);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(profile(user));
};

export const updateSelf = async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) ||
      Object.keys(body).some((key) => !['name', 'currentPassword', 'newPassword'].includes(key))) {
    return res.status(400).json({ error: 'Only name, currentPassword and newPassword are accepted' });
  }

  const { name, currentPassword, newPassword } = body;
  if (name === undefined && newPassword === undefined) {
    return res.status(400).json({ error: 'Supply a name or newPassword' });
  }
  const update = {};
  const filter = { _id: req.userId };
  if (name !== undefined) {
    if (typeof name !== 'string' || !NAME_PATTERN.test(name)) {
      return res.status(400).json({ error: 'Name must be 3-20 letters, numbers or underscores' });
    }
    update.name = name;
    update.nameLower = name.toLowerCase();
  }

  if (newPassword !== undefined) {
    if (typeof newPassword !== 'string' || newPassword.length < MIN_PASSWORD_LENGTH ||
        Buffer.byteLength(newPassword, 'utf8') > 72) {
      return res.status(400).json({ error: 'Password must be at least 6 characters and at most 72 UTF-8 bytes' });
    }
    const user = await User.findById(req.userId);
    if (!user) return res.status(404).json({ error: 'User not found' });
    if (typeof currentPassword !== 'string' || !(await bcrypt.compare(currentPassword, user.passwordHash))) {
      return res.status(403).json({ error: 'Current password is incorrect' });
    }
    // Refuse a concurrent password change using a now-outdated password.
    filter.passwordHash = user.passwordHash;
    update.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
  }

  try {
    const user = await User.findOneAndUpdate(filter, { $set: update }, {
      new: true,
      runValidators: true,
    });
    if (!user) return res.status(409).json({ error: 'Account changed, refresh and try again' });
    res.json(profile(user));
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ error: 'That name is taken' });
    throw error;
  }
};

export const deleteSelf = async (req, res) => {
  if (!(await removeUser(req.userId))) return res.status(404).json({ error: 'User not found' });
  await new Promise((resolve, reject) => {
    req.session.destroy((error) => (error ? reject(error) : resolve()));
  });
  res.clearCookie('connect.sid');
  res.status(204).end();
};

// GET the admin's list, with the number of score submissions per account.
export const listUsers = async (req, res) => {
  const [users, counts] = await Promise.all([
    User.find({}, 'name role createdAt').sort({ nameLower: 1, _id: 1 }).lean(),
    Score.aggregate([{ $group: { _id: '$user', count: { $sum: 1 } } }]),
  ]);
  const scores = new Map(counts.map((row) => [String(row._id), row.count]));
  res.json(users.map((user) => ({ ...profile(user), scores: scores.get(String(user._id)) || 0 })));
};
