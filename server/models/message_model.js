// message_model.js - model for the messages collection (contact form submissions)
// Author: Reachnid Group
// Centennial College - Fall 2026

// Players send these from the Contact page; admins read them on the Dashboard.

//=============================================================
//                          IMPORTS
//=============================================================

// import mongoose & schema
import mongoose from 'mongoose';
const { Schema } = mongoose;

//=============================================================
//                          SETTINGS
//=============================================================

// longest values accepted (the controller checks these too, with friendlier messages)
export const MAX_NAME = 100;
export const MAX_EMAIL = 254;
export const MAX_MESSAGE = 2000;

//=============================================================
//                          SCHEMA
//=============================================================

// create a schema for the messages collection
const messageSchema = new Schema({
  // what the sender typed in the form
  name: { type: String, required: true, maxlength: MAX_NAME },
  email: { type: String, required: true, maxlength: MAX_EMAIL },
  message: { type: String, required: true, maxlength: MAX_MESSAGE },

  // the account that sent it (kept as typed above even if the account is later renamed or deleted)
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },

  // has an admin marked it as read
  read: { type: Boolean, default: false },

  createdAt: { type: Date, default: Date.now },
});

// the dashboard lists the newest first
messageSchema.index({ createdAt: -1 });

//=============================================================
//                          EXPORTS
//=============================================================

// export the model to be used in other files
export default mongoose.model('Message', messageSchema);
