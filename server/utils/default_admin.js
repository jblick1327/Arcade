// default_admin.js - make sure the site always has an admin account to sign in with
// Author: Reachnid Group
// Centennial College - Fall 2026

// On startup the server creates the admin account below if it doesn't exist yet.
// Override the name and password with DEFAULT_ADMIN_NAME and DEFAULT_ADMIN_PASSWORD
// (e.g. in Render's environment), or turn it off with DEFAULT_ADMIN=off.
// An existing account is never changed: its password and role are left as they are.
//
// The built-in password below is public (it is in this repository), so on a public site - a
// production server with a real database - it is never used: set DEFAULT_ADMIN_PASSWORD there.
// It still works for local development and throwaway preview databases.

//=============================================================
//                          IMPORTS
//=============================================================

import bcrypt from 'bcryptjs';
import User from '../models/user_model.js';
import { NAME_PATTERN, BCRYPT_ROUNDS, validPassword } from './user_service.js';

//=============================================================
//                          SETTINGS
//=============================================================

export const DEFAULT_ADMIN_NAME = 'ReachnidAdmin';
export const DEFAULT_ADMIN_PASSWORD = 'admin123';

//=============================================================
//                          FUNCTION
//=============================================================

// create the default admin when it's missing
// `publicSite` - true for a production server on a real database (see server.js)
// returns 'off', 'created', 'exists', 'taken', 'needs-password' (public site with no password set)
// or 'insecure' (public site whose admin still accepts the built-in password)
export async function ensureDefaultAdmin(env = process.env, { publicSite = false } = {}) {
  if (env.DEFAULT_ADMIN === 'off') return 'off';

  const name = env.DEFAULT_ADMIN_NAME || DEFAULT_ADMIN_NAME;
  const password = env.DEFAULT_ADMIN_PASSWORD || DEFAULT_ADMIN_PASSWORD;
  if (!NAME_PATTERN.test(name) || !validPassword(password)) {
    throw new Error('DEFAULT_ADMIN_NAME or DEFAULT_ADMIN_PASSWORD breaks the account rules');
  }

  // the unique name index must exist, or two server starts could both create the account
  await User.init();
  const existing = await User.findOne({ nameLower: name.toLowerCase() });
  if (existing) {
    if (existing.role !== 'admin') {
      console.warn(`Default admin not created: "${name}" already belongs to a regular user.`);
      return 'taken';
    }
    // an admin made before this check may still have the public password - say so loudly
    if (publicSite && (await bcrypt.compare(DEFAULT_ADMIN_PASSWORD, existing.passwordHash))) {
      console.warn(
        `SECURITY: the admin "${name}" still uses the public default password. ` +
          'Sign in and change it on the Profile page now.',
      );
      return 'insecure';
    }
    return 'exists';
  }

  // never create an admin with the public password on a public site
  if (publicSite && password === DEFAULT_ADMIN_PASSWORD) {
    console.warn(
      'Default admin not created: set DEFAULT_ADMIN_PASSWORD (or DEFAULT_ADMIN=off) on a public site.',
    );
    return 'needs-password';
  }

  try {
    await User.create({
      name,
      nameLower: name.toLowerCase(),
      role: 'admin',
      passwordHash: await bcrypt.hash(password, BCRYPT_ROUNDS),
    });
  } catch (error) {
    // another server instance created it at the same moment
    if (error.code === 11000) return 'exists';
    throw error;
  }
  console.log(`Created the default admin account "${name}".`);
  return 'created';
}
