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
import gameRoutes from './routes/game_routes.js';
import { listGames } from './utils/game_catalog.js';
import { startTestApi } from './test-support/mongo_routes.js';

let api;
const password = 'fixture-user-password';
const replacement = 'fixture-new-password';

// a real 1x1 PNG, and the same bytes as the data URL the browser would send
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);
const pngUrl = (bytes = PNG) => `data:image/png;base64,${bytes.toString('base64')}`;

before(async () => {
  api = await startTestApi(userRoutes, adminRoutes, gameRoutes);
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
  assert.deepEqual(Object.keys(read.data).sort(), ['avatar', 'createdAt', 'id', 'name', 'role']);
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
  assert.deepEqual(Object.keys(result.data[0]).sort(), ['avatar', 'createdAt', 'id', 'name', 'role', 'scores']);
  assert.equal(result.data.find((u) => u.id === regular.id).scores, 2);
  assert.equal(result.data.find((u) => u.id === admin.id).scores, 0);
  assert.equal(result.data.find((u) => u.id === admin.id).role, 'admin');
});

test('avatar presets are validated and returned everywhere the user is', async () => {
  const { request } = await register('FixturePlayer');
  const fresh = await request('GET', '/users/me');
  assert.deepEqual(fresh.data.avatar, { icon: null, color: null, photo: null });

  assert.equal((await api.client()('PUT', '/users/me/avatar', { icon: 'alien' })).status, 401);
  assert.equal((await request('PUT', '/users/me/avatar', {})).status, 400);
  assert.equal((await request('PUT', '/users/me/avatar', { icon: 'not-an-icon' })).status, 400);
  assert.equal((await request('PUT', '/users/me/avatar', { color: '#ff0000' })).status, 400);
  assert.equal((await request('PUT', '/users/me/avatar', { icon: 'alien', role: 'admin' })).status, 400);

  const set = await request('PUT', '/users/me/avatar', { icon: 'alien', color: 'teal' });
  assert.equal(set.status, 200);
  assert.deepEqual(set.data.avatar, { icon: 'alien', color: 'teal', photo: null });
  assert.deepEqual((await request('GET', '/me')).data.user.avatar, set.data.avatar);

  // back to the first letter on the theme colour
  const cleared = await request('PUT', '/users/me/avatar', { icon: null, color: null });
  assert.deepEqual(cleared.data.avatar, { icon: null, color: null, photo: null });
});

test('avatar photos are checked, served to signed-in players and can be replaced or removed', async () => {
  const { request, id } = await register('FixturePlayer');
  const other = await register('OtherPlayer');

  // the bytes must really be an image, whatever the data URL claims
  const fake = pngUrl(Buffer.from('<svg onload="alert(1)"></svg>'));
  assert.equal((await request('PUT', '/users/me/avatar', { photo: fake })).status, 400);
  assert.equal((await request('PUT', '/users/me/avatar', { photo: 'https://example.com/me.png' })).status, 400);
  const huge = Buffer.concat([PNG, Buffer.alloc(65 * 1024)]);
  assert.equal((await request('PUT', '/users/me/avatar', { photo: pngUrl(huge) })).status, 413);

  const uploaded = await request('PUT', '/users/me/avatar', { photo: pngUrl() });
  assert.equal(uploaded.status, 200);
  const url = uploaded.data.avatar.photo;
  assert.match(url, new RegExp(`^/api/users/${id}/avatar\\?v=1$`));
  // the photo bytes are never sent with the user
  assert.equal((await User.findById(id).lean()).avatarPhoto, undefined);

  const path = url.slice('/api'.length);
  const served = await other.request('GET', path);
  assert.equal(served.status, 200);
  assert.equal(served.headers.get('content-type'), 'image/png');
  assert.equal(served.headers.get('x-content-type-options'), 'nosniff');
  assert.deepEqual(served.data, PNG);
  assert.equal((await api.client()('GET', path)).status, 401);
  assert.equal((await request('GET', `/users/${other.id}/avatar`)).status, 404);
  assert.equal((await request('GET', '/users/not-an-id/avatar')).status, 404);

  // a new upload gets a new URL, so browsers don't keep showing the old one
  const again = await request('PUT', '/users/me/avatar', { photo: pngUrl() });
  assert.match(again.data.avatar.photo, /\?v=2$/);

  const removed = await request('PUT', '/users/me/avatar', { photo: null, icon: 'rocket' });
  assert.deepEqual(removed.data.avatar, { icon: 'rocket', color: null, photo: null });
  assert.equal((await request('GET', path)).status, 404);
});

test('leaderboard rows include each player\'s avatar', async () => {
  const game = listGames().find((g) => g.mode !== 'match');
  const { request, id } = await register('FixturePlayer');
  await request('PUT', '/users/me/avatar', { icon: 'dragon', color: 'gold' });
  await Score.create({ user: id, game: game.slug, score: 5 });

  const board = await request('GET', `/games/${game.slug}/leaderboard`);
  assert.equal(board.status, 200);
  assert.deepEqual(board.data.map(({ name, score, avatar }) => ({ name, score, avatar })), [
    { name: 'FixturePlayer', score: 5, avatar: { icon: 'dragon', color: 'gold', photo: null } },
  ]);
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
