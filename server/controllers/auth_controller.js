// auth_controller.js - controller for handling register, login and logout requests
// Author: Reachnid Group
// Centennial College - Fall 2026

// Sessions are cookie-based (see server.js). The logged-in user's id is kept in req.session.userId

//=============================================================
//                          IMPORTS
//=============================================================

// import bcrypt for hashing passwords
import bcrypt from 'bcryptjs';

// import the user model
import User from '../models/user_model.js';

//=============================================================
//                         SETTINGS
//=============================================================

// name and password rules are shared with profile updates
import { NAME_PATTERN, BCRYPT_ROUNDS, validPassword, avatarOf } from '../utils/user_service.js';

// the user details we send back (never the password hash)
const publicUser = (user) => ({
  id: String(user._id),
  name: user.name,
  role: user.role === 'admin' ? 'admin' : 'user',
  avatar: avatarOf(user),
});

//=============================================================
//                          HELPERS
//=============================================================

// sign the user in on a brand-new session id, so a session cookie from before
// signing in (or from another account on a shared computer) can never carry over
function startSession(req, userId) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) return reject(error);
      req.session.userId = userId;
      resolve();
    });
  });
}

//=============================================================
//                      REQUEST HANDLERS
//=============================================================

// POST register a new account and log it in
export const register = async (req, res) => {
  // destructure the request body to get the name and password
  const { name, password } = req.body || {};

  // check the name and password are acceptable
  if (typeof name !== 'string' || !NAME_PATTERN.test(name)) {
    return res.status(400).json({ error: 'Name must be 3-20 letters, numbers or underscores' });
  }
  if (!validPassword(password)) {
    return res.status(400).json({ error: 'Password must be at least 6 characters and at most 72 UTF-8 bytes' });
  }

  // create the user and start their session
  try {
    const user = await User.create({
      name,
      nameLower: name.toLowerCase(),
      role: 'user',
      passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
    });
    await startSession(req, String(user._id));
    res.status(201).json(publicUser(user));
  } catch (e) {
    // 11000 = duplicate key, so the name is already taken
    if (e.code === 11000) return res.status(409).json({ error: 'That name is taken' });
    throw e;
  }
};

// POST log in with a name and password
export const login = async (req, res) => {
  // destructure the request body to get the name and password
  const { name, password } = req.body || {};

  // find the user by name (names are not case-sensitive)
  const user =
    typeof name === 'string' && typeof password === 'string'
      ? await User.findOne({ nameLower: name.toLowerCase() })
      : null;

  // same message for a wrong name or a wrong password, so names can't be guessed
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Wrong name or password' });
  }

  // start the session
  await startSession(req, String(user._id));
  res.json(publicUser(user));
};

// POST log out by destroying the session and its cookie
export const logout = (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.status(204).end();
  });
};

// GET the logged-in user, or { user: null } for guests
export const getMe = async (req, res) => {
  const user = req.session.userId ? await User.findById(req.session.userId) : null;
  res.json({ user: user ? publicUser(user) : null });
};
