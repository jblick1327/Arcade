// Tests for browser-independent stale-response and polling helpers.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { latestRequest, startPolling } from '../../client/src/utils/requests.js';

function harness(onStop) {
  let next = 0;
  const timers = new Map();
  const listeners = new Set();
  const results = [];
  const pending = [];
  let requests = 0;
  const visibility = {
    hidden: false,
    addEventListener(_, listener) { listeners.add(listener); },
    removeEventListener(_, listener) { listeners.delete(listener); },
  };
  const poll = startPolling({
    interval: 100,
    request: () => {
      requests++;
      return new Promise((resolve) => pending.push(resolve));
    },
    onResult: (data) => results.push(data),
    isDone: (data) => data === 'done',
    onStop,
    visibility,
    schedule(fn, delay) { timers.set(++next, { fn, delay }); return next; },
    cancel(id) { timers.delete(id); },
  });
  return {
    poll, results, timers, pending, listeners,
    get requests() { return requests; },
    delay() { return [...timers.values()][0]?.delay; },
    tick() {
      const [id, timer] = [...timers][0];
      timers.delete(id);
      return timer.fn();
    },
    async reply(status, data) {
      pending.shift()({ status, data });
      await Promise.resolve();
    },
    hidden(value) {
      visibility.hidden = value;
      for (const listener of [...listeners]) listener();
    },
  };
}

test('only the newest request can publish and cleanup invalidates it', () => {
  const latest = latestRequest();
  const a = latest.begin();
  const b = latest.begin();
  assert.equal(a(), false);
  assert.equal(b(), true);
  latest.invalidate();
  assert.equal(b(), false);
});

test('polling is serialized and refresh discards an older in-flight response', async () => {
  const h = harness();
  assert.equal(h.delay(), 0);
  const first = h.tick();
  h.poll.refresh();
  h.poll.refresh();
  assert.equal(h.requests, 1);
  assert.equal(h.timers.size, 0);
  await h.reply(200, 'old');
  await first;
  assert.deepEqual(h.results, []);
  assert.equal(h.delay(), 0);
  const second = h.tick();
  await h.reply(200, 'new');
  await second;
  assert.deepEqual(h.results, ['new']);
  assert.equal(h.delay(), 100);
  h.poll.stop();
});

test('5xx and network errors back off and success resets the delay', async () => {
  const h = harness();
  for (const [status, delay] of [[503, 200], [0, 400], [200, 100]]) {
    const run = h.tick();
    await h.reply(status, 'ok');
    await run;
    assert.equal(h.delay(), delay);
  }
  assert.deepEqual(h.results, ['ok']);
  h.poll.stop();
});

test('408 and 429 back off like server errors instead of stopping', async () => {
  const h = harness();
  for (const [status, delay] of [[429, 200], [408, 400]]) {
    const run = h.tick();
    await h.reply(status, null);
    await run;
    assert.equal(h.delay(), delay);
  }
  assert.equal(h.listeners.size, 1);
  h.poll.stop();
});

test('4xx stops polling even when visibility changes or refresh is requested', async () => {
  const stops = [];
  const h = harness((status) => stops.push(status));
  const run = h.tick();
  await h.reply(404, null);
  await run;
  assert.deepEqual(stops, [404]);
  h.hidden(true);
  h.hidden(false);
  h.poll.refresh();
  assert.equal(h.timers.size, 0);
  assert.equal(h.listeners.size, 0);
});

test('hidden tabs pause, discard in-flight results and resume when visible', async () => {
  const h = harness();
  const run = h.tick();
  h.hidden(true);
  await h.reply(200, 'hidden');
  await run;
  assert.deepEqual(h.results, []);
  assert.equal(h.timers.size, 0);
  h.hidden(false);
  assert.equal(h.delay(), 0);
  const resumed = h.tick();
  await h.reply(200, 'done');
  await resumed;
  assert.deepEqual(h.results, ['done']);
  assert.equal(h.timers.size, 0);
  assert.equal(h.listeners.size, 0);
});

test('cleanup stops timers and ignores a late response', async () => {
  const h = harness();
  const run = h.tick();
  h.poll.stop();
  await h.reply(200, 'late');
  await run;
  assert.deepEqual(h.results, []);
  assert.equal(h.timers.size, 0);
  assert.equal(h.listeners.size, 0);
});
