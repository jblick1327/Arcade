// auth_routes.js - routes for registering, logging in and logging out
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

// import express & create router
import { Router } from 'express';
const router = Router();

// import auth controller & the limits on password guessing and sign-up spam
import { register, login, logout, getMe } from '../controllers/auth_controller.js';
import { registerLimit, loginAccountLimit, loginAddressLimit } from '../middleware/rate_limit.js';

//=============================================================
//                        AUTH ROUTES
//=============================================================

// POST register a new account
router.post('/auth/register', registerLimit, register);

// POST log in (wrong passwords are limited per account and per address)
router.post('/auth/login', loginAddressLimit, loginAccountLimit, login);

// POST log out
router.post('/auth/logout', logout);

// GET the logged-in user
router.get('/me', getMe);

//=============================================================
//                          EXPORT
//=============================================================

// export the router
export default router;
