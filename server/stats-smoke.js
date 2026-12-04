// Real MongoDB tests for statistics routes (run by npm run test:smoke).
// Author: Reachnid Group
// Centennial College - Fall 2026

import assert from 'node:assert/strict';
import { before, after, beforeEach, test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import User from './models/user_model.js';
import Score from './models/score_model.js';
import Match from './models/match_model.js';
import statsRoutes from './routes/stats_routes.js';
import { startTestApi } from './test-support/mongo_routes.js';

const high = `stats-high-${process.pid}`;
const low = `stats-low-${process.pid}`;
const online = `stats-match-${process.pid}`;
const removed = `stats-removed-${process.pid}`;
const fixtureDirs = [];
const empty = {
  gamesPlayed: 0,
  uniqueGamesPlayed: 0,
  bestScores: [],
  matchWins: 0,
  matchLosses: 0,
  matchDraws: 0,
};
let api;

before(async () => {
  for (const [slug, scoreOrder] of [[high, 'desc'], [low, 'asc']]) {
    const dir = path.join('games', slug);
    fs.mkdirSync(dir);
    fixtureDirs.push(dir);
    fs.writeFileSync(path.join(dir, 'index.html'), '<!doctype html>');
    fs.writeFileSync(path.join(dir, 'game.json'), JSON.stringify({ mode: 'score', scoreOrder }));
  }
  api = await startTestApi(statsRoutes);
}, { timeout: 180_000 });

after(async () => {
  try {
    if (api) await api.stop();
  } finally {
    for (const dir of fixtureDirs) fs.rmSync(dir, { recursive: true, force: true });
  }
});
beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Score.deleteMany({}), Match.deleteMany({})]);
});

async function register(name, role = 'user') {
  const request = api.client();
  const result = await request('POST', '/auth/register', { name, password: 'fixture-stats-password' });
  assert.equal(result.status, 201);
  const id = result.data.id;
  if (role === 'admin') await User.updateOne({ _id: id }, { role });
  return { id, request };
}

test('guests and regular users cannot access admin stats; new users see empty stats', async () => {
  const guest = api.client();
  assert.equal((await guest('GET', '/stats/me')).status, 401);
  assert.equal((await guest('GET', '/stats')).status, 403);
  const player = await register('FixturePlayer');
  assert.equal((await player.request('GET', '/stats')).status, 403);
  const response = await player.request('GET', '/stats/me');
  assert.equal(response.status, 200);
  assert.deepEqual(response.data, empty);

  const admin = await register('FixtureAdmin', 'admin');
  const site = await admin.request('GET', '/stats');
  assert.equal(site.status, 200);
  assert.deepEqual(site.data, { users: 2, scores: 0, matches: 0, newUsers: 2, mostPlayedGame: null });
  await User.updateOne({ _id: admin.id }, { role: 'user' });
  assert.equal((await admin.request('GET', '/stats')).status, 403);
});

test('personal stats count only own scores and completed matches and respect score order', async () => {
  const p = await register('FixturePlayer');
  const q = await register('OtherPlayer');
  const a = await register('ThirdPlayer');
  const b = await register('FourthPlayer');

  await Score.create([
    { user: p.id, game: high, score: 9 },
    { user: p.id, game: high, score: 20 },
    { user: p.id, game: low, score: 12 },
    { user: p.id, game: low, score: 3 },
    { user: p.id, game: removed, score: 100 },
    { user: q.id, game: high, score: 999 },
  ]);
  await Match.create([
    { game: online, players: [q.id, a.id, b.id, p.id], status: 'done', winner: 3 },
    { game: online, players: [q.id, p.id], status: 'done', winner: 0 },
    { game: online, players: [p.id, q.id], status: 'done', winner: null },
    { game: online, players: [p.id, q.id], status: 'active' },
    { game: online, players: [p.id], status: 'waiting' },
    { game: online, players: [q.id, a.id], status: 'done', winner: 1 },
  ]);
  const response = await p.request('GET', '/stats/me');
  assert.equal(response.status, 200);
  assert.deepEqual(response.data, {
    gamesPlayed: 8,
    uniqueGamesPlayed: 4,
    bestScores: [
      { game: high, score: 20 },
      { game: low, score: 3 },
      { game: removed, score: null },
    ],
    matchWins: 1,
    matchLosses: 1,
    matchDraws: 1,
  });
  const other = await q.request('GET', '/stats/me');
  assert.equal(other.status, 200);
  assert.equal(other.data.gamesPlayed, 5);
  assert.equal(other.data.matchWins, 1);
  assert.equal(other.data.matchLosses, 2);
  assert.equal(other.data.matchDraws, 1);
});

test('admin stats count all records, recent users and completed plays across the site', async () => {
  const admin = await register('FixtureAdmin', 'admin');
  const p = await register('FixturePlayer');
  const old = await register('OldPlayer');
  await User.updateOne({ _id: old.id }, { createdAt: new Date(Date.now() - 8 * 86400000) });
  await Score.create([
    { user: p.id, game: high, score: 1 },
    { user: p.id, game: high, score: 2 },
    { user: old.id, game: low, score: 3 },
  ]);
  await Match.create([
    { game: online, players: [p.id, old.id], status: 'done', winner: 0 },
    { game: online, players: [p.id, old.id], status: 'done', winner: null },
    { game: online, players: [p.id, old.id], status: 'active' },
    { game: online, players: [p.id], status: 'waiting' },
  ]);
  const tied = await admin.request('GET', '/stats');
  assert.equal(tied.status, 200);
  assert.deepEqual(tied.data, {
    users: 3, scores: 3, matches: 4, newUsers: 2,
    mostPlayedGame: { game: high, plays: 2 },
  });
  await Match.create({ game: online, players: [p.id, old.id], status: 'done', winner: 1 });
  const result = await admin.request('GET', '/stats');
  assert.equal(result.status, 200);
  assert.deepEqual(result.data, {
    users: 3, scores: 3, matches: 5, newUsers: 2,
    mostPlayedGame: { game: online, plays: 3 },
  });
});
