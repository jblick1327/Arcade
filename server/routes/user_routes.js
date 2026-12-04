// user_routes.js - routes for managing your own account, and the admin user list
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

// import express & create router
import { Router } from 'express';
const router = Router();

// import the login checks & the limit on account changes
import { requireAuth, requireAdmin } from '../middleware/auth_middleware.js';
import { accountLimit } from '../middleware/rate_limit.js';

// import user controller
import {
  getSelf,
  updateSelf,
  deleteSelf,
  listUsers,
  updateAvatar,
  getAvatar,
} from '../controllers/user_controller.js';

//=============================================================
//                        USER ROUTES
//=============================================================

// GET your own profile
router.get('/users/me', requireAuth, getSelf);

// PUT a new name or password
router.put('/users/me', requireAuth, accountLimit, updateSelf);

// DELETE your own account
router.delete('/users/me', requireAuth, deleteSelf);

// PUT a new avatar (preset icon & colour, or a photo)
router.put('/users/me/avatar', requireAuth, accountLimit, updateAvatar);

// GET a player's avatar photo (signed-in players only, like the leaderboard)
router.get('/users/:id/avatar', requireAuth, getAvatar);

// GET every user (admins only)
router.get('/users', requireAdmin, listUsers);

//=============================================================
//                          EXPORT
//=============================================================

// export the router
export default router;
