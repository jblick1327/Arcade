// auth_middleware.js - middleware that protects routes which need a logged-in user
// Author: Reachnid Group
// Centennial College - Fall 2026

import User from '../models/user_model.js';

//=============================================================
//                         MIDDLEWARE
//=============================================================

// only let the request through when the session has a logged-in user
export async function requireAuth(req, res, next) {
  // no user in the session - stop here
  if (!req.session?.userId || !(await User.findById(req.session.userId))) {
    return res.status(401).json({ error: 'Log in first' });
  }

  // copy the user id onto the request so handlers can use req.userId
  req.userId = req.session.userId;
  next();
}

// check the current database role, never a role supplied by the browser or cached in a session
export async function requireAdmin(req, res, next) {
  const user = req.session?.userId ? await User.findById(req.session.userId) : null;
  if (user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admins only' });
  }

  req.userId = String(user._id);
  next();
}
