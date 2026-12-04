// user_controller.js - profile read, update and account deletion
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import User from '../models/user_model.js';
import Score from '../models/score_model.js';
import {
  profile,
  removeUser,
  sendRemoveError,
  NAME_PATTERN,
  BCRYPT_ROUNDS,
  validPassword,
  AVATAR_ICONS,
  AVATAR_COLORS,
  MAX_AVATAR_BYTES,
  imageType,
} from '../utils/user_service.js';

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
    if (!validPassword(newPassword)) {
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

// PUT /users/me/avatar - any of:
//   icon   one of AVATAR_ICONS, or null for the first letter of the name
//   color  one of AVATAR_COLORS, or null for the site's theme colour
//   photo  a data URL (data:image/png|jpeg|webp;base64,...) to upload, or null to remove the photo
export const updateAvatar = async (req, res) => {
  const body = req.body;
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length === 0 ||
      Object.keys(body).some((key) => !['icon', 'color', 'photo'].includes(key))) {
    return res.status(400).json({ error: 'Send icon, color and/or photo' });
  }

  const set = {};
  const unset = {};
  if ('icon' in body) {
    if (body.icon !== null && !AVATAR_ICONS.includes(body.icon)) {
      return res.status(400).json({ error: 'Unknown avatar icon' });
    }
    set.avatarIcon = body.icon;
  }
  if ('color' in body) {
    if (body.color !== null && !AVATAR_COLORS.includes(body.color)) {
      return res.status(400).json({ error: 'Unknown avatar colour' });
    }
    set.avatarColor = body.color;
  }
  if ('photo' in body) {
    if (body.photo === null) {
      unset.avatarPhoto = '';
      set.avatarPhotoType = null;
    } else {
      const match = typeof body.photo === 'string' && /^data:image\/[a-z]+;base64,([A-Za-z0-9+/]+={0,2})$/.exec(body.photo);
      const bytes = match ? Buffer.from(match[1], 'base64') : null;
      const type = bytes && imageType(bytes);
      if (!type) return res.status(400).json({ error: 'The photo must be a PNG, JPEG or WebP image' });
      if (bytes.length > MAX_AVATAR_BYTES) return res.status(413).json({ error: 'That photo is too big' });
      set.avatarPhoto = bytes;
      set.avatarPhotoType = type;
    }
  }

  const update = { $set: set };
  if (Object.keys(unset).length) update.$unset = unset;
  if (set.avatarPhotoType) update.$inc = { avatarVersion: 1 };
  const user = await User.findByIdAndUpdate(req.userId, update, { new: true, runValidators: true });
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(profile(user));
};

// GET /users/:id/avatar - a player's uploaded photo (signed-in players only, like the leaderboard)
export const getAvatar = async (req, res) => {
  const user = mongoose.isObjectIdOrHexString(req.params.id)
    ? await User.findById(req.params.id).select('+avatarPhoto avatarPhotoType')
    : null;
  if (!user?.avatarPhoto || !user.avatarPhotoType) return res.status(404).json({ error: 'No photo' });

  // the URL carries ?v=<version>, so a new upload gets a new URL and this one never changes
  res.set({
    'Content-Type': user.avatarPhotoType,
    'Cache-Control': 'private, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': "default-src 'none'; sandbox",
  });
  res.send(user.avatarPhoto);
};

export const deleteSelf = async (req, res) => {
  const result = await removeUser(req.userId);
  if (result !== 'deleted') return sendRemoveError(res, result);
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
