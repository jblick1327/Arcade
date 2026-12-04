// rate_limit.js - middleware that limits how often one client can call a route
// Author: Reachnid Group
// Centennial College - Fall 2026

// Stops password guessing and spam (e.g. thousands of fake page views). Counts are kept in memory,
// so they reset when the server restarts and are per server instance - fine for one Render
// instance. Over the limit the client gets 429 with a Retry-After header.

//=============================================================
//                          SETTINGS
//=============================================================

// never track more than this many clients at once, so the map can't eat the server's memory
const MAX_KEYS = 10_000;

//=============================================================
//                         MIDDLEWARE
//=============================================================

// rateLimit({ windowMs, max, key?, counts?, message? })
//   windowMs - length of the counting window in milliseconds
//   max      - requests allowed per window
//   key      - (req) => string identifying the client; the IP address by default
//              (server.js trusts Render's proxy, so req.ip is the real client)
//   counts   - which requests use up the allowance: 'all' (default), 'failures' (an error
//              status, e.g. wrong passwords) or 'successes' (e.g. messages actually sent, so
//              fixing a typo in a form never counts against you)
export function rateLimit({
  windowMs,
  max,
  key = (req) => req.ip,
  counts = 'all',
  message = 'Too many requests - try again later',
}) {
  const hits = new Map(); // client key -> { count, resetAt }

  // forget finished windows now and then
  const sweep = () => {
    const now = Date.now();
    for (const [k, entry] of hits) if (entry.resetAt <= now) hits.delete(k);
  };
  setInterval(sweep, windowMs).unref();

  return (req, res, next) => {
    const now = Date.now();
    const k = String(key(req));
    let entry = hits.get(k);
    if (!entry || entry.resetAt <= now) {
      // a full map: clear finished windows, then drop the oldest clients if still too many
      if (hits.size >= MAX_KEYS) {
        sweep();
        for (const oldest of hits.keys()) {
          if (hits.size < MAX_KEYS) break;
          hits.delete(oldest);
        }
      }
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(k, entry);
    }

    if (entry.count >= max) {
      res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ error: message });
    }

    // count it now (so a burst of requests at once can't all slip through), then give the
    // count back once the response shows it wasn't the kind being counted
    entry.count += 1;
    if (counts !== 'all') {
      res.on('finish', () => {
        const failed = res.statusCode >= 400;
        if (counts === 'failures' ? !failed : failed) entry.count -= 1;
      });
    }
    next();
  };
}

//=============================================================
//                          LIMITS
//=============================================================

const MINUTE = 60 * 1000;

// the signed-in user, falling back to the IP address
const byUser = (req) => req.userId || req.session?.userId || req.ip;

// wrong passwords: 10 per account per address every 15 minutes, and 100 per address overall
// (keyed by account too, so a class sharing one network address doesn't lock each other out)
export const loginAccountLimit = rateLimit({
  windowMs: 15 * MINUTE,
  max: 10,
  counts: 'failures',
  key: (req) =>
    `${req.ip}|${String(req.body?.name ?? '')
      .toLowerCase()
      .slice(0, 40)}`,
  message: 'Too many wrong passwords - wait 15 minutes and try again',
});
export const loginAddressLimit = rateLimit({
  windowMs: 15 * MINUTE,
  max: 100,
  counts: 'failures',
  message: 'Too many wrong passwords - wait 15 minutes and try again',
});

// new accounts: 50 per address an hour (generous, for a classroom on one network)
export const registerLimit = rateLimit({
  windowMs: 60 * MINUTE,
  max: 50,
  message: 'Too many new accounts from your network - try again later',
});

// page views: 600 a minute per address (a whole class browsing from one network stays well under)
export const visitLimit = rateLimit({ windowMs: MINUTE, max: 600 });

// scores: 60 a minute per player
export const scoreLimit = rateLimit({ windowMs: MINUTE, max: 60, key: byUser });

// contact form messages: 5 every 10 minutes per player
export const contactLimit = rateLimit({
  windowMs: 10 * MINUTE,
  max: 5,
  key: byUser,
  counts: 'successes',
  message: 'You have sent several messages already - please wait a few minutes',
});

// account changes (name, password, avatar): 30 a minute per player
export const accountLimit = rateLimit({ windowMs: MINUTE, max: 30, key: byUser });
