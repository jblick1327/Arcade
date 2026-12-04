// rate_limit.test.js - tests for the request limits on logins, sign-ups and spam-prone routes
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import express from 'express';

// import the code being tested
import { rateLimit } from '../middleware/rate_limit.js';

//=============================================================
//                         TEST SETUP
//=============================================================

// a tiny app: /ok always succeeds, /fail always fails, /by-name is keyed by the body's name
let server;
let base;
before(async () => {
  const app = express();
  app.use(express.json());
  app.get('/ok', rateLimit({ windowMs: 60_000, max: 3 }), (req, res) => res.json({ ok: true }));
  const failures = rateLimit({ windowMs: 60_000, max: 2, counts: 'failures' });
  app.post('/login', failures, (req, res) =>
    req.body.password === 'right' ? res.json({ ok: true }) : res.status(401).json({ error: 'no' }),
  );
  const sends = rateLimit({ windowMs: 60_000, max: 2, counts: 'successes' });
  app.post('/send', sends, (req, res) =>
    req.body.valid ? res.status(201).json({ ok: true }) : res.status(400).json({ error: 'no' }),
  );
  const byName = rateLimit({ windowMs: 60_000, max: 1, key: (req) => req.body.name });
  app.post('/by-name', byName, (req, res) => res.json({ ok: true }));
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

const post = (path, body) =>
  fetch(base + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

//=============================================================
//                           TESTS
//=============================================================

test('requests over the limit get 429 with Retry-After', async () => {
  for (let i = 0; i < 3; i++) assert.equal((await fetch(base + '/ok')).status, 200);
  const blocked = await fetch(base + '/ok');
  assert.equal(blocked.status, 429);
  assert.ok(Number(blocked.headers.get('retry-after')) > 0);
  assert.match((await blocked.json()).error, /too many/i);
});

test('counts: failures counts wrong passwords, not successful logins', async () => {
  // successes never use up the allowance
  for (let i = 0; i < 5; i++)
    assert.equal((await post('/login', { password: 'right' })).status, 200);
  assert.equal((await post('/login', { password: 'wrong' })).status, 401);
  assert.equal((await post('/login', { password: 'wrong' })).status, 401);
  // two failures used it up - even the right password now waits
  assert.equal((await post('/login', { password: 'right' })).status, 429);
});

test('each key has its own allowance', async () => {
  assert.equal((await post('/by-name', { name: 'a' })).status, 200);
  assert.equal((await post('/by-name', { name: 'a' })).status, 429);
  assert.equal((await post('/by-name', { name: 'b' })).status, 200);
});

test('counts: successes ignores rejected attempts, like a form with a typo', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await post('/send', { valid: false })).status, 400);
  assert.equal((await post('/send', { valid: true })).status, 201);
  assert.equal((await post('/send', { valid: true })).status, 201);
  assert.equal((await post('/send', { valid: true })).status, 429);
});
