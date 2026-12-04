// Real MongoDB route tests for the contact form and the admin inbox (run by npm run test:smoke).
// Author: Reachnid Group
// Centennial College - Fall 2026

import assert from 'node:assert/strict';
import { before, after, beforeEach, test } from 'node:test';
import User from './models/user_model.js';
import Message from './models/message_model.js';
import contactRoutes from './routes/contact_routes.js';
import adminRoutes from './routes/admin_routes.js';
import { startTestApi } from './test-support/mongo_routes.js';

let api;
const password = 'fixture-user-password';

before(
  async () => {
    api = await startTestApi(contactRoutes, adminRoutes);
  },
  { timeout: 180_000 },
);
after(async () => {
  if (api) await api.stop();
});
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Message.deleteMany({})]);
});

async function register(name, role = 'user') {
  const request = api.client();
  const result = await request('POST', '/auth/register', { name, password });
  assert.equal(result.status, 201);
  if (role === 'admin') await User.updateOne({ _id: result.data.id }, { role });
  return { request, id: result.data.id };
}

const valid = {
  name: 'Fixture Player',
  email: 'player@example.com',
  message: 'Hello!\nSecond line.',
};

test('signed-in players can send a message; the fields are checked', async () => {
  assert.equal((await api.client()('POST', '/contact', valid)).status, 401);

  const { request, id } = await register('FixturePlayer');
  for (const bad of [
    {},
    { ...valid, name: '   ' },
    { ...valid, name: 'x'.repeat(101) },
    { ...valid, email: 'not-an-email' },
    { ...valid, email: { $ne: null } },
    { ...valid, message: '' },
    { ...valid, message: 'x'.repeat(2001) },
  ]) {
    assert.equal((await request('POST', '/contact', bad)).status, 400, JSON.stringify(bad));
  }

  const sent = await request('POST', '/contact', { ...valid, name: '  Fixture Player  ' });
  assert.equal(sent.status, 201);
  const [stored] = await Message.find({}).lean();
  assert.equal(stored.name, 'Fixture Player');
  assert.equal(stored.message, valid.message);
  assert.equal(String(stored.user), id);
  assert.equal(stored.read, false);
});

test('a player can only send a few messages in a row', async () => {
  const { request } = await register('ChattyPlayer');
  for (let i = 0; i < 5; i++) assert.equal((await request('POST', '/contact', valid)).status, 201);
  assert.equal((await request('POST', '/contact', valid)).status, 429);
  // another player is unaffected
  const other = await register('QuietPlayer');
  assert.equal((await other.request('POST', '/contact', valid)).status, 201);
});

test('only admins can read, mark and delete messages', async () => {
  const player = await register('FixturePlayer');
  const admin = await register('FixtureAdmin', 'admin');
  await player.request('POST', '/contact', { ...valid, message: 'first' });
  await player.request('POST', '/contact', { ...valid, message: 'second' });

  assert.equal((await player.request('GET', '/admin/messages')).status, 403);
  assert.equal((await api.client()('GET', '/admin/messages')).status, 403);

  const inbox = await admin.request('GET', '/admin/messages');
  assert.equal(inbox.status, 200);
  assert.deepEqual(
    inbox.data.map((m) => m.message),
    ['second', 'first'],
  );
  assert.deepEqual(Object.keys(inbox.data[0]).sort(), [
    'createdAt',
    'email',
    'id',
    'message',
    'name',
    'read',
    'userId',
  ]);
  const { id } = inbox.data[0];

  assert.equal(
    (await player.request('PATCH', `/admin/messages/${id}`, { read: true })).status,
    403,
  );
  assert.equal(
    (await admin.request('PATCH', `/admin/messages/${id}`, { read: 'yes' })).status,
    400,
  );
  assert.equal(
    (await admin.request('PATCH', '/admin/messages/not-an-id', { read: true })).status,
    404,
  );
  const marked = await admin.request('PATCH', `/admin/messages/${id}`, { read: true });
  assert.equal(marked.status, 200);
  assert.equal(marked.data.read, true);

  assert.equal((await player.request('DELETE', `/admin/messages/${id}`)).status, 403);
  assert.equal((await admin.request('DELETE', `/admin/messages/${id}`)).status, 204);
  assert.equal((await admin.request('DELETE', `/admin/messages/${id}`)).status, 404);
  assert.equal(await Message.countDocuments(), 1);
});
