// visit_routes.js - page-view tracking for the admin dashboard
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

// import express & create router
import { Router } from 'express';
const router = Router();

// import visit controller & the limit on page views per address
import { trackVisit } from '../controllers/visit_controller.js';
import { visitLimit } from '../middleware/rate_limit.js';

//=============================================================
//                        VISIT ROUTES
//=============================================================

// POST a page view (anyone, signed in or not)
router.post('/visits', visitLimit, trackVisit);

//=============================================================
//                          EXPORT
//=============================================================

// export the router
export default router;
