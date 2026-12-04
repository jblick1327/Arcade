// reset-admin-password.js - set a new password for an existing admin, on a confirmed database
// Author: Reachnid Group
// Centennial College - Fall 2026

// Run manually, never during server startup:
//
//   NEW_ADMIN_PASSWORD=<new password> node server/reset-admin-password.js <admin-name> <database-name>
//
// MONGODB_URI comes from .env (or the environment). The database name argument must match the
// database in MONGODB_URI, so the wrong database is never changed by accident. Only an existing
// admin's password is changed - regular users are never touched and nobody is promoted.
// The password is read from the environment, not the command line, so it isn't echoed back.

//=============================================================
//                          IMPORTS
//=============================================================

import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/user_model.js';
import { BCRYPT_ROUNDS, validPassword } from './utils/user_service.js';
import { DEFAULT_ADMIN_PASSWORD } from './utils/default_admin.js';

//=============================================================
//                          SETTINGS
//=============================================================

const { MONGODB_URI, NEW_ADMIN_PASSWORD } = process.env;
const [adminName, confirmedDb] = process.argv.slice(2);

//=============================================================
//                          FUNCTION
//=============================================================

async function reset() {
  if (!MONGODB_URI || !adminName || !confirmedDb) {
    throw new Error(
      'Set usage: NEW_ADMIN_PASSWORD=... node server/reset-admin-password.js <admin-name> <database-name>',
    );
  }
  if (!validPassword(NEW_ADMIN_PASSWORD) || NEW_ADMIN_PASSWORD === DEFAULT_ADMIN_PASSWORD) {
    throw new Error(
      'Set NEW_ADMIN_PASSWORD to a private password of 6+ characters (at most 72 UTF-8 bytes).',
    );
  }

  // don't create collections or indexes until the database name is confirmed
  await mongoose.connect(MONGODB_URI, { autoCreate: false, autoIndex: false });
  if (mongoose.connection.name !== confirmedDb) {
    throw new Error('Set the database name argument to match the database in MONGODB_URI.');
  }

  const passwordHash = await bcrypt.hash(NEW_ADMIN_PASSWORD, BCRYPT_ROUNDS);
  const result = await User.updateOne(
    { nameLower: adminName.toLowerCase(), role: 'admin' },
    { $set: { passwordHash } },
  );
  if (result.matchedCount === 0)
    throw new Error(`Set an existing admin's name - "${adminName}" is not one.`);
  console.log(`Password changed for admin "${adminName}". Their other sessions stay signed in.`);
}

try {
  await reset();
} catch (error) {
  // never print connection strings or passwords
  const message = error.message.startsWith('Set ')
    ? error.message.replace(/^Set usage: /, 'Usage: ')
    : 'Check the database configuration and connectivity.';
  console.error('Could not reset the admin password:', message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
