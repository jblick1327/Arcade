// admin_routes.test.js - permission and moderation route tests
// Author: Reachnid Group
// Centennial College - Fall 2026

import assert from 'node:assert/strict';
import { after, before, beforeEach, test } from 'node:test';
import express from 'express';
import mongoose from 'mongoose';
import User from '../models/user_model.js';
import Score from '../models/score_model.js';
import Match from '../models/match_model.js';
import adminRoutes from '../routes/admin_routes.js';
import { requireAuth } from '../middleware/auth_middleware.js';

const id = () => String(new mongoose.Types.ObjectId());
const admin = id();
const player = id();
const victim = id();
const score = id();
const match = id();
const otherScore = id();
const otherMatch = id();
let users, scores, matches, as, server, base;

function remove(map, key) {
  const doc = map.get(String(key));
  map.delete(String(key));
  return doc || null;
}

User.findById = async (key) => users.get(String(key)) || null;
User.countDocuments = async ({ role }) =>
  [...users.values()].filter((u) => u.role === role).length;
User.findByIdAndDelete = async (key) => remove(users, key);
Score.findByIdAndDelete = async (key) => remove(scores, key);
Match.findByIdAndDelete = async (key) => remove(matches, key);
Score.deleteMany = async ({ user }) => {
  for (const [key, value] of scores) if (value.user === user) scores.delete(key);
};
Match.deleteMany = async ({ players }) => {
  for (const [key, value] of matches) if (value.players.includes(players)) matches.delete(key);
};

before(async () => {
  const app = express();
  app.use(express.json());
  app.use((req, res, next) => {
    req.session = { userId: as };
    next();
  });
  app.use('/api', adminRoutes);
  app.get('/api/protected-test', requireAuth, (req, res) => res.sendStatus(204));
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api`;
});
after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});
beforeEach(() => {
  users = new Map([
    [admin, { _id: admin, role: 'admin' }],
    [player, { _id: player, role: 'user' }],
    [victim, { _id: victim }], // legacy user without a role
  ]);
  scores = new Map([[score, { user: victim }], [otherScore, { user: player }]]);
  matches = new Map([
    [match, { players: [victim, player], status: 'active' }],
    [otherMatch, { players: [player, admin], status: 'done' }],
  ]);
  as = admin;
});

async function del(path) {
  const response = await fetch(base + '/admin/' + path, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ role: 'admin' }), // a client-supplied role must never count
  });
  return response.status;
}

test('guests, users, legacy users and missing accounts cannot delete anything', async () => {
  for (const identity of [null, player, victim, id()]) {
    as = identity;
    for (const path of [`users/${victim}`, `scores/${score}`, `matches/${match}`]) {
      assert.equal(await del(path), 403);
    }
  }
  assert.equal(users.size, 3);
  assert.equal(scores.size, 2);
  assert.equal(matches.size, 2);
});

test('an admin can delete another user and only that user’s related records', async () => {
  assert.equal(await del(`users/${victim}`), 204);
  assert.equal(users.has(victim), false);
  assert.equal(scores.has(score), false);
  assert.equal(matches.has(match), false);
  assert.equal(scores.has(otherScore), true);
  assert.equal(matches.has(otherMatch), true);
  as = victim;
  assert.equal((await fetch(base + '/protected-test')).status, 401);
});

test('an admin can delete any score or match', async () => {
  assert.equal(await del(`scores/${score}`), 204);
  assert.equal(await del(`matches/${otherMatch}`), 204);
  assert.equal(scores.has(score), false);
  assert.equal(matches.has(otherMatch), false);
  assert.equal(users.size, 3);
});

test('missing and malformed ids return 404 to admins', async () => {
  for (const type of ['users', 'scores', 'matches']) {
    assert.equal(await del(`${type}/bad-id`), 404);
    assert.equal(await del(`${type}/${id()}`), 404);
  }
});

test('demoting an admin immediately revokes access without logging them out', async () => {
  users.get(admin).role = 'user';
  assert.equal(await del(`scores/${score}`), 403);
  assert.equal(scores.has(score), true);
});

test('the last admin cannot be deleted, but another admin can', async () => {
  assert.equal(await del(`users/${admin}`), 409);
  assert.equal(users.has(admin), true);
  users.get(player).role = 'admin';
  assert.equal(await del(`users/${admin}`), 204);
  assert.equal(users.has(admin), false);
});
