// stats_routes.js - personal and admin statistics routes
// Author: Reachnid Group
// Centennial College - Fall 2026

import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth_middleware.js';
import { getMyStats, getSiteStats } from '../controllers/stats_controller.js';

const router = Router();

router.get('/stats/me', requireAuth, getMyStats);
router.get('/stats', requireAdmin, getSiteStats);

export default router;
