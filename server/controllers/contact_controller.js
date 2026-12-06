// contact_controller.js - controller for contact form messages (sending, and the admin inbox)
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

// import mongoose (for id checks) & the message model with its limits
import mongoose from 'mongoose';
import Message, { MAX_NAME, MAX_EMAIL, MAX_MESSAGE } from '../models/message_model.js';

//=============================================================
//                          SETTINGS
//=============================================================

// simple "something@something.something" email check (same as the Contact page)
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// most messages the admin inbox returns at once (newest first)
const INBOX_LIMIT = 200;

//=============================================================
//                          HELPERS
//=============================================================

// the message details sent to admins
const messageResponse = (m) => ({
  id: String(m._id),
  name: m.name,
  email: m.email,
  message: m.message,
  read: m.read,
  createdAt: m.createdAt,
  userId: m.user ? String(m.user) : null,
});

// a trimmed string no longer than `max`, or null when it is missing, empty or too long
const field = (value, max) => {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : null;
};

//=============================================================
//                      REQUEST HANDLERS
//=============================================================

// POST /contact - body { name, email, message } from a signed-in player
export const createMessage = async (req, res) => {
  const { name, email, message } = req.body || {};

  // check every field
  const cleanName = field(name, MAX_NAME);
  const cleanEmail = field(email, MAX_EMAIL);
  const cleanMessage = field(message, MAX_MESSAGE);
  if (!cleanName) return res.status(400).json({ error: `Name must be 1-${MAX_NAME} characters` });
  if (!cleanEmail || !EMAIL_PATTERN.test(cleanEmail)) {
    return res.status(400).json({ error: 'Enter a valid email' });
  }
  if (!cleanMessage) {
    return res.status(400).json({ error: `Message must be 1-${MAX_MESSAGE} characters` });
  }

  // create the message document in the database
  await Message.create({
    name: cleanName,
    email: cleanEmail,
    message: cleanMessage,
    user: req.userId,
  });
  res.status(201).json({ ok: true });
};

// GET /admin/messages - the newest messages first
export const listMessages = async (req, res) => {
  const messages = await Message.find({}).sort({ createdAt: -1, _id: -1 }).limit(INBOX_LIMIT);
  res.json(messages.map(messageResponse));
};

// PATCH /admin/messages/:id - body { read: true | false }
export const updateMessage = async (req, res) => {
  const { id } = req.params;
  const { read } = req.body || {};
  if (typeof read !== 'boolean')
    return res.status(400).json({ error: 'read must be true or false' });

  // find the message by id and update it
  const message = mongoose.isObjectIdOrHexString(id)
    ? await Message.findByIdAndUpdate(id, { $set: { read } }, { new: true })
    : null;
  if (!message) return res.status(404).json({ error: 'Message not found' });
  res.json(messageResponse(message));
};

// DELETE /admin/messages/:id
export const deleteMessage = async (req, res) => {
  const { id } = req.params;
  const message = mongoose.isObjectIdOrHexString(id) ? await Message.findByIdAndDelete(id) : null;
  if (!message) return res.status(404).json({ error: 'Message not found' });
  res.status(204).end();
};
