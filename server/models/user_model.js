// user_model.js - model for the users collection in the database
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

// import mongoose & schema
import mongoose from 'mongoose';
const { Schema } = mongoose;

//=============================================================
//                          SCHEMA
//=============================================================

// create a schema for the users collection
const userSchema = new Schema({
  // display name, exactly as the player typed it
  name: { type: String, required: true },

  // lowercase copy of the name, so names are unique regardless of case
  nameLower: { type: String, required: true, unique: true },

  // bcrypt hash of the password (the password itself is never stored)
  passwordHash: { type: String, required: true },

  // public registration always creates a regular user
  role: { type: String, enum: ['user', 'admin'], default: 'user', required: true },

  createdAt: { type: Date, default: Date.now },

  // avatar - a preset icon on a colour, or an uploaded photo (the photo wins when there is one)
  // allowed icons and colours are listed in utils/user_service.js
  avatarIcon: { type: String, default: null }, // null = the first letter of the name
  avatarColor: { type: String, default: null }, // null = the site's theme colour

  // the photo itself is only loaded when asked for (GET /users/:id/avatar), never with the user
  avatarPhoto: { type: Buffer, select: false },
  avatarPhotoType: { type: String, default: null }, // its MIME type - null when there is no photo
  avatarVersion: { type: Number, default: 0 }, // goes up with each upload, so browsers fetch the new one
});

//=============================================================
//                          EXPORTS
//=============================================================

// export the model to be used in other files
export default mongoose.model('User', userSchema);
