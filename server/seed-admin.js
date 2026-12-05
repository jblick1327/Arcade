// seed-admin.js - create a demo admin on an explicitly confirmed database
// Author: Reachnid Group
// Centennial College - Fall 2026

// Run manually, never during server startup. No default credentials are provided.
import 'dotenv/config';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from './models/user_model.js';

const { MONGODB_URI, DEMO_ADMIN_NAME, DEMO_ADMIN_PASSWORD, IS_PULL_REQUEST } = process.env;
const confirmedDb = process.argv[2];

async function seed() {
  if (IS_PULL_REQUEST === 'true' || !MONGODB_URI || !confirmedDb) {
    throw new Error('Set MONGODB_URI and pass the intended database name as an argument. No previews.');
  }
  if (!/^[A-Za-z0-9_]{3,20}$/.test(DEMO_ADMIN_NAME || '')) {
    throw new Error('Set DEMO_ADMIN_NAME to 3-20 letters, numbers or underscores.');
  }
  if (
    !DEMO_ADMIN_PASSWORD ||
    DEMO_ADMIN_PASSWORD.length < 12 ||
    Buffer.byteLength(DEMO_ADMIN_PASSWORD, 'utf8') > 72
  ) {
    throw new Error('Set DEMO_ADMIN_PASSWORD to at least 12 characters and at most 72 UTF-8 bytes.');
  }

  // Disable automatic collection/index creation until the database name is confirmed.
  await mongoose.connect(MONGODB_URI, { autoCreate: false, autoIndex: false });
  if (mongoose.connection.name !== confirmedDb) {
    throw new Error('Set the database name argument to match the intended database in MONGODB_URI.');
  }
  await User.createIndexes();
  const nameLower = DEMO_ADMIN_NAME.toLowerCase();
  const existing = await User.findOne({ nameLower });
  if (existing) {
    if (existing.role !== 'admin') throw new Error('Name already belongs to a regular user.');
    console.log('Admin already exists; credentials unchanged.');
    return;
  }

  await User.create({
    name: DEMO_ADMIN_NAME,
    nameLower,
    passwordHash: await bcrypt.hash(DEMO_ADMIN_PASSWORD, 10),
    role: 'admin',
  });
  console.log('Demo admin created.');
}

try {
  await seed();
} catch (error) {
  // Do not print connection strings or passwords.
  const message = error.code === 11000
    ? 'Name already taken.'
    : error.message.startsWith('Set ') || error.message.startsWith('Name already')
      ? error.message
      : 'Check database configuration and connectivity.';
  console.error('Could not seed admin:', message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
