// visit_controller.js - records page views for the admin dashboard's traffic charts
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

import User from '../models/user_model.js';
import Visit from '../models/visit_model.js';

//=============================================================
//                          SETTINGS
//=============================================================

// site paths only, e.g. "/", "/play/snake" - anything else is refused
const PATH_PATTERN = /^\/[A-Za-z0-9_\-/]{0,99}$/;

// the random id the browser makes with crypto.randomUUID()
const VISITOR_PATTERN = /^[A-Za-z0-9-]{8,64}$/;

//=============================================================
//                      REQUEST HANDLERS
//=============================================================

// POST /api/visits { path, visitor } - record one page view
export const trackVisit = async (req, res) => {
  const { path, visitor } = req.body || {};
  if (typeof path !== 'string' || !PATH_PATTERN.test(path)) {
    return res.status(400).json({ error: 'Bad path' });
  }
  if (typeof visitor !== 'string' || !VISITOR_PATTERN.test(visitor)) {
    return res.status(400).json({ error: 'Bad visitor id' });
  }

  // the role comes from the session, so the browser can't claim to be an admin
  const user = req.session?.userId ? await User.findById(req.session.userId, 'role') : null;
  const role = !user ? 'visitor' : user.role === 'admin' ? 'admin' : 'user';

  await Visit.create({ path, role, visitor });
  res.status(204).end();
};
