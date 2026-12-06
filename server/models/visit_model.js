// visit_model.js - model for the visits collection (one document per page view)
// Author: Reachnid Group
// Centennial College - Fall 2026

// Feeds the site-traffic charts on the admin dashboard. Visits delete themselves after
// 90 days, so the collection stays small on a free database.

//=============================================================
//                          IMPORTS
//=============================================================

// import mongoose & schema
import mongoose from 'mongoose';
const { Schema } = mongoose;

//=============================================================
//                          SETTINGS
//=============================================================

// how long a visit is kept before MongoDB removes it
export const VISIT_TTL_DAYS = 90;

//=============================================================
//                          SCHEMA
//=============================================================

// create a schema for the visits collection
const visitSchema = new Schema({
  // the page that was opened, e.g. "/play/snake" (no query string)
  path: { type: String, required: true },

  // who opened it: a signed-out visitor, a user or an admin (read from the session, not the browser)
  role: { type: String, enum: ['visitor', 'user', 'admin'], required: true },

  // random id the browser keeps in localStorage, so unique visitors can be counted
  visitor: { type: String, required: true },

  at: { type: Date, default: Date.now },
});

// lets MongoDB delete old visits by itself, and serves the "last 30 days" queries
visitSchema.index({ at: 1 }, { expireAfterSeconds: VISIT_TTL_DAYS * 24 * 60 * 60 });

//=============================================================
//                          EXPORTS
//=============================================================

// export the model to be used in other files
export default mongoose.model('Visit', visitSchema);
