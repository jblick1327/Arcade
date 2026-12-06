// admin_routes.js - routes reserved for administrators
// Author: Reachnid Group
// Centennial College - Fall 2026

import { Router } from 'express';
import { requireAdmin } from '../middleware/auth_middleware.js';
import { deleteUser, deleteScore, deleteMatch } from '../controllers/admin_controller.js';

const router = Router();

// check admin privileges before every request under /admin
router.use('/admin', requireAdmin);
router.delete('/admin/users/:id', deleteUser);
router.delete('/admin/scores/:id', deleteScore);
router.delete('/admin/matches/:id', deleteMatch);

export default router;
