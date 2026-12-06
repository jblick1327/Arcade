// admin_routes.js - routes reserved for administrators
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

// import express & create router
import { Router } from 'express';
const router = Router();

// import the admin check
import { requireAdmin } from '../middleware/auth_middleware.js';

// import admin & dashboard controllers
import {
  deleteUser,
  updateUserRole,
  deleteScore,
  deleteMatch,
} from '../controllers/admin_controller.js';
import { getDashboard } from '../controllers/dashboard_controller.js';
import { listMessages, updateMessage, deleteMessage } from '../controllers/contact_controller.js';

//=============================================================
//                        ADMIN ROUTES
//=============================================================

// check admin privileges before every request under /admin
router.use('/admin', requireAdmin);

// GET the dashboard numbers and charts
router.get('/admin/dashboard', getDashboard);

// PATCH a user's role
router.patch('/admin/users/:id', updateUserRole);

// DELETE a user with their scores and matches
router.delete('/admin/users/:id', deleteUser);

// DELETE a score
router.delete('/admin/scores/:id', deleteScore);

// DELETE a match
router.delete('/admin/matches/:id', deleteMatch);

// GET the contact form messages, newest first
router.get('/admin/messages', listMessages);

// PATCH a message as read or unread
router.patch('/admin/messages/:id', updateMessage);

// DELETE a message
router.delete('/admin/messages/:id', deleteMessage);

//=============================================================
//                          EXPORT
//=============================================================

// export the router
export default router;
