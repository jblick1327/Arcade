// Real MongoDB route tests for account management (run by npm run test:smoke).
// Author: Reachnid Group
// Centennial College - Fall 2026

import assert from 'node:assert/strict';
import { before, after, beforeEach, test } from 'node:test';
import User from './models/user_model.js';
import Score from './models/score_model.js';
import Match from './models/match_model.js';
import userRoutes from './routes/user_routes.js';
import adminRoutes from './routes/admin_routes.js';
import { startTestApi } from './test-support/mongo_routes.js';

let api;
const password = 'fixture-user-password';
const replacement = 'fixture-new-password';

before(async () => {
  api = await startTestApi(userRoutes, adminRoutes);
}, { timeout: 180_000 });
after(async () => {
  if (api) await api.stop();
});
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Score.deleteMany({}), Match.deleteMany({})]);
});

async function register(name) {
  const request = api.client();
  const result = await request('POST', '/auth/register', { name, password });
  assert.equal(result.status, 201);
  return { request, id: result.data.id };
}

test('own account routes require a current authenticated user', async () => {
  const guest = api.client();
  for (const method of ['GET', 'PUT', 'DELETE']) {
    assert.equal((await guest(method, '/users/me')).status, 401);
  }
  assert.equal((await guest('GET', '/users')).status, 403);
});

test('read and update own profile without exposing private fields', async () => {
  const { request, id } = await register('FixturePlayer');
  const read = await request('GET', '/users/me');
  assert.equal(read.status, 200);
  assert.deepEqual(Object.keys(read.data).sort(), ['createdAt', 'id', 'name', 'role']);
  assert.equal(read.data.id, id);
  assert.equal(read.data.role, 'user');

  await register('TakenName');
  assert.equal((await request('PUT', '/users/me', { name: 'takenname' })).status, 409);
  assert.equal((await request('PUT', '/users/me', { name: 'bad name' })).status, 400);
  assert.equal((await request('PUT', '/users/me', { role: 'admin' })).status, 400);
  assert.equal((await request('PUT', '/users/me', { name: 'NewName', id })).status, 400);
  const updated = await request('PUT', '/users/me', { name: 'NewName' });
  assert.equal(updated.status, 200);
  assert.equal(updated.data.name, 'NewName');
  assert.equal((await request('GET', '/me')).data.user.name, 'NewName');
  assert.equal((await User.findById(id)).nameLower, 'newname');
  assert.equal((await api.client()('POST', '/auth/login', { name: 'FixturePlayer', password })).status, 401);
  assert.equal((await api.client()('POST', '/auth/login', { name: 'newname', password })).status, 200);
});

test('password change requires the current password and stores a new hash', async () => {
  const { request, id } = await register('FixturePlayer');
  const oldHash = (await User.findById(id)).passwordHash;
  assert.equal((await request('PUT', '/users/me', { newPassword: replacement })).status, 403);
  assert.equal((await request('PUT', '/users/me', { currentPassword: 'wrong', newPassword: replacement })).status, 403);
  assert.equal((await request('PUT', '/users/me', { currentPassword: password, newPassword: 'short' })).status, 400);
  assert.equal((await request('PUT', '/users/me', { currentPassword: password, newPassword: 'x'.repeat(73) })).status, 400);
  assert.equal((await User.findById(id)).passwordHash, oldHash);
  assert.equal((await request('PUT', '/users/me', { currentPassword: password, newPassword: replacement })).status, 200);
  const newHash = (await User.findById(id)).passwordHash;
  assert.notEqual(newHash, oldHash);
  assert.notEqual(newHash, replacement);
  const visitor = api.client();
  assert.equal((await visitor('POST', '/auth/login', { name: 'FixturePlayer', password })).status, 401);
  assert.equal((await visitor('POST', '/auth/login', { name: 'FixturePlayer', password: replacement })).status, 200);
});

test('self deletion deletes matches, removes only own scores and invalidates sessions', async () => {
  const { request, id } = await register('FixturePlayer');
  const opponent = await register('Opponent');
  const other = await register('OtherPlayer');
  const secondSession = api.client();
  assert.equal((await secondSession('POST', '/auth/login', { name: 'FixturePlayer', password })).status, 200);
  await Score.create([{ user: id, game: 'test', score: 7 }, { user: opponent.id, game: 'test', score: 8 }]);
  await Match.create([
    { game: 'test', players: [id, opponent.id], status: 'active' },
    { game: 'test', players: [id, other.id], status: 'done', winner: 0 },
    { game: 'test', players: [opponent.id, other.id], status: 'active' },
  ]);
  assert.equal((await request('DELETE', '/users/me')).status, 204);
  assert.equal(await User.findById(id), null);
  assert.equal(await Score.countDocuments({ user: id }), 0);
  assert.equal(await Score.countDocuments({ user: opponent.id }), 1);
  assert.equal(await Match.countDocuments({ players: id }), 0);
  assert.equal(await Match.countDocuments({}), 1);
  assert.equal((await request('GET', '/me')).data.user, null);
  assert.equal((await secondSession('GET', '/users/me')).status, 401);
  assert.equal((await secondSession('POST', '/auth/login', { name: 'FixturePlayer', password })).status, 401);
});

test('admin list returns safe profiles and score counts only to admins', async () => {
  const regular = await register('Regular');
  const admin = await register('FixtureAdmin');
  await User.updateOne({ _id: admin.id }, { role: 'admin' });
  await Score.create([{ user: regular.id, game: 'test', score: 1 }, { user: regular.id, game: 'test', score: 2 }]);
  assert.equal((await regular.request('GET', '/users')).status, 403);
  const result = await admin.request('GET', '/users');
  assert.equal(result.status, 200);
  assert.equal(result.data.length, 2);
  assert.deepEqual(Object.keys(result.data[0]).sort(), ['createdAt', 'id', 'name', 'role', 'scores']);
  assert.equal(result.data.find((u) => u.id === regular.id).scores, 2);
  assert.equal(result.data.find((u) => u.id === admin.id).scores, 0);
  assert.equal(result.data.find((u) => u.id === admin.id).role, 'admin');
});

test('the last admin cannot delete their own account', async () => {
  const admin = await register('OnlyAdmin');
  await User.updateOne({ _id: admin.id }, { role: 'admin' });
  assert.equal((await admin.request('DELETE', '/users/me')).status, 409);
  assert.notEqual(await User.findById(admin.id), null);
  const second = await register('SecondAdmin');
  await User.updateOne({ _id: second.id }, { role: 'admin' });
  assert.equal((await admin.request('DELETE', '/users/me')).status, 204);
});
