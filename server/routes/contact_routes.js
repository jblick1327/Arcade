// contact_routes.js - route for sending a contact form message
// Author: Reachnid Group
// Centennial College - Fall 2026

// The admin inbox (reading, marking and deleting messages) is in admin_routes.js.

//=============================================================
//                          IMPORTS
//=============================================================

// import express & create router
import { Router } from 'express';
const router = Router();

// import the login check & the limit on messages per player
import { requireAuth } from '../middleware/auth_middleware.js';
import { contactLimit } from '../middleware/rate_limit.js';

// import contact controller
import { createMessage } from '../controllers/contact_controller.js';

//=============================================================
//                       CONTACT ROUTES
//=============================================================

// POST a contact form message (signed-in players, like the Contact page)
router.post('/contact', requireAuth, contactLimit, createMessage);

//=============================================================
//                          EXPORT
//=============================================================

// export the router
export default router;
