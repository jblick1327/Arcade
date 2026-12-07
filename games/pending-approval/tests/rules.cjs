const assert = require('node:assert/strict');
const { test } = require('node:test');
const { CODES, DURATION, ticketFor, createRun } = require('../rules.js');

test('initialization and processing delays ignore early attempts', () => {
  const game = createRun(1000, () => {});
  assert.equal(game.file(ticketFor(1).answer, 4499), false);
  assert.equal(game.file(ticketFor(1).answer, 4500), true);
  assert.equal(game.run.score, 1);
  assert.equal(game.file(ticketFor(2).answer, 4500), false);
  assert.equal(game.run.ticket, 2);
});

test('every third submission is rejected even when correct', () => {
  const game = createRun(0, () => {});
  for (let i = 1; i <= 3; i++) {
    assert.equal(game.file(ticketFor(i).answer, game.run.readyAt), true);
  }
  assert.equal(game.run.score, 2);
  assert.equal(game.run.rejected, 1);
});

test('fourth ticket requires the opposite code', () => {
  for (let n = 1; n <= 40; n++) {
    const ticket = ticketFor(n);
    assert.equal(ticket.reverse, n % 4 === 0);
    assert.equal(ticket.answer, ticket.reverse ? CODES[3 - CODES.indexOf(ticket.code)] : ticket.code);
  }
});

test('wrong forms subtract a point, but never below zero', () => {
  const game = createRun(0, () => {});
  game.file(ticketFor(1).answer, game.run.readyAt);
  for (let i = 2; i <= 3; i++) {
    game.file(CODES.find((code) => code !== ticketFor(i).answer), game.run.readyAt);
  }
  assert.equal(game.run.score, 0);
  assert.equal(game.run.rejected, 2);
});

test('deadline sends exactly one finite score, including an idle run', () => {
  const scores = [];
  const game = createRun(1000, (score) => scores.push(score));
  game.file(ticketFor(1).answer, game.run.readyAt);
  game.tick(1000 + DURATION - 1);
  assert.deepEqual(scores, []);
  assert.equal(game.file(ticketFor(2).answer, 1000 + DURATION), false);
  game.tick(1000 + DURATION + 1);
  assert.deepEqual(scores, [1]);
  const idle = createRun(0, (score) => scores.push(score));
  idle.tick(DURATION);
  assert.deepEqual(scores, [1, 0]);
});

test('a perfect run is possible but mandatory delays and rejections cap output', () => {
  const game = createRun(0, () => {});
  while (game.run.readyAt < DURATION) {
    game.file(ticketFor(game.run.ticket).answer, game.run.readyAt);
  }
  assert.ok(game.run.score > 0);
  assert.ok(game.run.score < 20);
  assert.ok(game.run.rejected > 0);
});
