// user_routes.js - account management and administrator user list
// Author: Reachnid Group
// Centennial College - Fall 2026

import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth_middleware.js';
import { getSelf, updateSelf, deleteSelf, listUsers } from '../controllers/user_controller.js';

const router = Router();

router.get('/users/me', requireAuth, getSelf);
router.put('/users/me', requireAuth, updateSelf);
router.delete('/users/me', requireAuth, deleteSelf);
router.get('/users', requireAdmin, listUsers);

export default router;
