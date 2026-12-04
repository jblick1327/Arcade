// requests.js - request ordering and visibility-aware polling
// Author: Reachnid Group
// Centennial College - Fall 2026

// Only the most recent request may publish a response. Invalidate on cleanup.
export function latestRequest() {
  let generation = 0;
  return {
    begin() {
      const current = ++generation;
      return () => current === generation;
    },
    invalidate() {
      generation++;
    },
  };
}

// Network errors, 5xx, 408 (timeout) and 429 (rate limited) are worth retrying later.
export const isRetryable = (status) =>
  status === 0 || status === 408 || status === 429 || status >= 500;

// One request at a time, no overlapping intervals. Any other 4xx is terminal until
// the owning page/bridge is recreated (onStop gets the status); retryable errors back off.
export function startPolling({
  request,
  onResult,
  interval,
  initialDelay = 0,
  initialFailures = 0,
  isDone = () => false,
  onStop = () => {},
  visibility = document,
  schedule = setTimeout,
  cancel = clearTimeout,
}) {
  let timer = null;
  let stopped = false;
  let running = false;
  let pending = false;
  let failures = initialFailures;
  let generation = 0;

  function clearTimer() {
    if (timer !== null) cancel(timer);
    timer = null;
  }

  function stop() {
    stopped = true;
    generation++;
    clearTimer();
    visibility.removeEventListener('visibilitychange', changed);
  }

  function queue(delay) {
    clearTimer();
    if (!stopped && !visibility.hidden) timer = schedule(run, delay);
  }

  async function run() {
    timer = null;
    if (stopped || visibility.hidden || running) return;
    running = true;
    pending = false;
    const current = generation;
    let result;
    try {
      result = await request();
    } catch {
      result = { status: 0, data: null };
    } finally {
      running = false;
    }
    if (stopped) return;

    const { status } = result;
    if (status >= 400 && !isRetryable(status)) {
      stop();
      onStop(status);
      return;
    }
    failures = isRetryable(status) ? Math.min(failures + 1, 5) : 0;
    if (current === generation && !visibility.hidden && status === 200) {
      onResult(result.data);
      if (isDone(result.data)) {
        stop();
        return;
      }
    }
    if (visibility.hidden) return;
    // A manual refresh replaces stale in-flight results, but cannot bypass backoff.
    queue(failures ? interval * 2 ** failures : pending ? 0 : interval);
  }

  function refresh() {
    if (stopped) return;
    generation++;
    pending = true;
    if (!running && !failures) queue(0);
  }

  function changed() {
    if (stopped) return;
    generation++;
    clearTimer();
    if (!visibility.hidden) {
      pending = true;
      if (!running) queue(failures ? interval * 2 ** failures : 0);
    }
  }

  visibility.addEventListener('visibilitychange', changed);
  queue(initialDelay);
  return { refresh, stop };
}
