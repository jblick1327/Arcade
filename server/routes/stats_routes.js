// stats_routes.js - personal and admin statistics routes
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

// import express & create router
import { Router } from 'express';
const router = Router();

// import the login checks
import { requireAuth, requireAdmin } from '../middleware/auth_middleware.js';

// import stats controller
import { getMyStats, getSiteStats } from '../controllers/stats_controller.js';

//=============================================================
//                        STATS ROUTES
//=============================================================

// GET your own stats
router.get('/stats/me', requireAuth, getMyStats);

// GET site-wide stats (admins only)
router.get('/stats', requireAdmin, getSiteStats);

//=============================================================
//                          EXPORT
//=============================================================

// export the router
export default router;
