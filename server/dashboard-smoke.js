// Real MongoDB route tests for the dashboard, page-view tracking, role changes and the
// default admin account (run by npm run test:smoke).
// Author: Reachnid Group
// Centennial College - Fall 2026

import assert from 'node:assert/strict';
import { before, after, beforeEach, test } from 'node:test';
import bcrypt from 'bcryptjs';
import User from './models/user_model.js';
import Score from './models/score_model.js';
import Match from './models/match_model.js';
import Visit from './models/visit_model.js';
import adminRoutes from './routes/admin_routes.js';
import visitRoutes from './routes/visit_routes.js';
import { startTestApi } from './test-support/mongo_routes.js';
import {
  ensureDefaultAdmin,
  DEFAULT_ADMIN_NAME,
  DEFAULT_ADMIN_PASSWORD,
} from './utils/default_admin.js';

let api;
const password = 'fixture-user-password';
const visitor = '6f1c1d2e-0000-4000-8000-000000000001';

before(
  async () => {
    api = await startTestApi(adminRoutes, visitRoutes);
  },
  { timeout: 180_000 },
);
after(async () => {
  if (api) await api.stop();
});
beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Score.deleteMany({}),
    Match.deleteMany({}),
    Visit.deleteMany({}),
  ]);
});

async function register(name, role = 'user') {
  const request = api.client();
  const result = await request('POST', '/auth/register', { name, password });
  assert.equal(result.status, 201);
  if (role === 'admin') await User.updateOne({ _id: result.data.id }, { role });
  return { request, id: result.data.id };
}

test('the default admin is created once and can sign in with the simple password', async () => {
  assert.equal(await ensureDefaultAdmin({}), 'created');
  assert.equal(await ensureDefaultAdmin({}), 'exists');
  assert.equal(await User.countDocuments({ role: 'admin' }), 1);

  const request = api.client();
  const login = await request('POST', '/auth/login', {
    name: DEFAULT_ADMIN_NAME,
    password: DEFAULT_ADMIN_PASSWORD,
  });
  assert.equal(login.status, 200);
  assert.equal(login.data.role, 'admin');
  assert.equal((await request('GET', '/admin/dashboard')).status, 200);
});

test('a public site never creates an admin with the public password, and flags an old one', async () => {
  const site = { publicSite: true };
  assert.equal(await ensureDefaultAdmin({}, site), 'needs-password');
  assert.equal(await ensureDefaultAdmin({ DEFAULT_ADMIN_PASSWORD }, site), 'needs-password');
  assert.equal(await User.countDocuments({ role: 'admin' }), 0);

  // an admin created before this check, still on the public password
  assert.equal(await ensureDefaultAdmin({}), 'created');
  assert.equal(await ensureDefaultAdmin({}, site), 'insecure');

  // once its password is changed it is fine
  await User.updateOne(
    { nameLower: DEFAULT_ADMIN_NAME.toLowerCase() },
    { passwordHash: await bcrypt.hash('a-private-admin-password', 4) },
  );
  assert.equal(await ensureDefaultAdmin({}, site), 'exists');
});

test('a public site creates the admin with its own password', async () => {
  const env = { DEFAULT_ADMIN_PASSWORD: 'a-private-admin-password' };
  assert.equal(await ensureDefaultAdmin(env, { publicSite: true }), 'created');
  const login = await api.client()('POST', '/auth/login', {
    name: DEFAULT_ADMIN_NAME,
    password: env.DEFAULT_ADMIN_PASSWORD,
  });
  assert.equal(login.status, 200);
});

test('the default admin never takes over or changes an existing account', async () => {
  await register(DEFAULT_ADMIN_NAME);
  assert.equal(await ensureDefaultAdmin({}), 'taken');
  const user = await User.findOne({ nameLower: DEFAULT_ADMIN_NAME.toLowerCase() });
  assert.equal(user.role, 'user');
  assert.ok(await bcrypt.compare(password, user.passwordHash));
  assert.equal(await ensureDefaultAdmin({ DEFAULT_ADMIN: 'off' }), 'off');
});

test('visits record the role from the session, not from the browser', async () => {
  const guest = api.client();
  assert.equal(
    (await guest('POST', '/visits', { path: '/play', visitor, role: 'admin' })).status,
    204,
  );
  const member = await register('Member');
  assert.equal((await member.request('POST', '/visits', { path: '/about', visitor })).status, 204);
  const admin = await register('Boss', 'admin');
  assert.equal(
    (await admin.request('POST', '/visits', { path: '/dashboard', visitor })).status,
    204,
  );

  const roles = (await Visit.find().sort({ at: 1 })).map((v) => [v.path, v.role]);
  assert.deepEqual(roles, [
    ['/play', 'visitor'],
    ['/about', 'user'],
    ['/dashboard', 'admin'],
  ]);
});

test('bad visit paths and visitor ids are refused', async () => {
  const guest = api.client();
  assert.equal(
    (await guest('POST', '/visits', { path: 'https://evil.example', visitor })).status,
    400,
  );
  assert.equal((await guest('POST', '/visits', { path: '/<script>', visitor })).status, 400);
  assert.equal((await guest('POST', '/visits', { path: '/play', visitor: 'x' })).status, 400);
  assert.equal((await guest('POST', '/visits', {})).status, 400);
  assert.equal(await Visit.countDocuments(), 0);
});

test('only admins can open the dashboard', async () => {
  assert.equal((await api.client()('GET', '/admin/dashboard')).status, 403);
  const member = await register('Member');
  assert.equal((await member.request('GET', '/admin/dashboard')).status, 403);
});

test('the dashboard counts traffic, sign-ups, plays and describes the collections', async () => {
  const admin = await register('Boss', 'admin');
  const member = await register('Member');
  const guest = api.client();
  await guest('POST', '/visits', { path: '/', visitor });
  await guest('POST', '/visits', { path: '/play', visitor });
  await member.request('POST', '/visits', { path: '/play', visitor: `${visitor.slice(0, -1)}2` });
  await Score.create({ user: member.id, game: 'snake', score: 10 });
  await Match.create({
    game: 'automate',
    players: [member.id, admin.id],
    status: 'done',
    winner: 0,
  });
  await Match.create({ game: 'automate', players: [member.id], status: 'waiting' });

  const { status, data } = await admin.request('GET', '/admin/dashboard');
  assert.equal(status, 200);

  const { traffic, breakdowns, database } = data;
  assert.equal(traffic.days.length, 30);
  const today = traffic.days.at(-1);
  assert.equal(today.day, new Date().toISOString().slice(0, 10));
  assert.deepEqual(
    { views: today.views, visitors: today.visitors, signups: today.signups, plays: today.plays },
    { views: 3, visitors: 2, signups: 2, plays: 2 },
  );
  assert.deepEqual(traffic.totals, { views: 3, visitors: 2, signups: 2, plays: 2 });
  assert.deepEqual(traffic.byRole, { visitor: 2, user: 1, admin: 0 });
  assert.deepEqual(traffic.topPages, [
    { path: '/play', views: 2 },
    { path: '/', views: 1 },
  ]);

  assert.deepEqual(breakdowns.usersByRole, { user: 1, admin: 1 });
  assert.deepEqual(breakdowns.matchesByStatus, { waiting: 1, active: 0, done: 1 });
  assert.equal(breakdowns.playsByGame.length, 2);

  const users = database.collections.find((c) => c.name === 'users');
  assert.equal(users.count, 2);
  assert.ok(users.fields.some((f) => f.name === 'role' && f.enum.includes('admin')));
  const scores = database.collections.find((c) => c.name === 'scores');
  assert.equal(scores.fields.find((f) => f.name === 'user').ref, 'users');
  const matches = database.collections.find((c) => c.name === 'matches');
  assert.equal(matches.fields.find((f) => f.name === 'players').ref, 'users');
  // field names only - never stored values such as password hashes
  assert.ok(!JSON.stringify(data).includes('$2'));
});

test('admins can change roles, but never demote the last admin', async () => {
  const admin = await register('Boss', 'admin');
  const member = await register('Member');

  assert.equal(
    (await member.request('PATCH', `/admin/users/${admin.id}`, { role: 'user' })).status,
    403,
  );
  assert.equal(
    (await admin.request('PATCH', `/admin/users/${member.id}`, { role: 'owner' })).status,
    400,
  );
  assert.equal(
    (await admin.request('PATCH', '/admin/users/not-an-id', { role: 'admin' })).status,
    404,
  );
  assert.equal(
    (await admin.request('PATCH', `/admin/users/${admin.id}`, { role: 'user' })).status,
    409,
  );

  const promoted = await admin.request('PATCH', `/admin/users/${member.id}`, { role: 'admin' });
  assert.equal(promoted.status, 200);
  assert.equal(promoted.data.role, 'admin');
  assert.deepEqual(Object.keys(promoted.data).sort(), ['avatar', 'createdAt', 'id', 'name', 'role']);

  // two admins now, so one can be demoted
  assert.equal(
    (await member.request('PATCH', `/admin/users/${admin.id}`, { role: 'user' })).status,
    200,
  );
  assert.equal((await admin.request('GET', '/admin/dashboard')).status, 403);
});
