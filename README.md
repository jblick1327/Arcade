# Arcade

_Author: Reachnid Group_

Arcade hosts browser games made by classmates, with leaderboards and online multiplayer.

[Play Arcade](https://arcade-ivmq.onrender.com/) · [Watch the project demo](https://github.com/user-attachments/assets/3b82cf3b-05ee-453c-82a3-95c21cf3db77)

## What's inside

- **Pages:** Home, Games, Leaderboard, About Us, Contact, sign-in / register, and a play page for each game. Signed-in players can pick light/dark, a font size and a theme colour on their Profile page.
- **Games:** 2048, Automate (online, 2 players), Boarded Up, Crowns & Bones (online, 4 players), Doors, MERN Stacker, Retro Paddle, Scarab 21 and Snake. Each one is a folder in `games/`.
- **Code:** an Express + MongoDB API in `server/` (models, controllers, routes, middleware, utils), a React client in `client/src/` (components, hooks, pages, styles, utils), and the game SDK in `sdk/`.

Made by the REACHNID team: Darryn, Adrian, Ahmed, Lex and James.

## Contribute

- [Add a game](GAMES.md) using `games/_template/` and a static file server. You don't need MongoDB or the full site for this.
- [Read the architecture guide](ARCHITECTURE.md) for the client, server, SDK, and [hosting setup](ARCHITECTURE.md#free-hosting-render--mongodb-atlas).

Open pull requests against `master`. Run `npm test` and `npm run build` before submitting.

## Run locally

Install Node 22+ and run:

```sh
npm ci
npm run dev:local        # Express on :3000 and Vite on :5173 - open http://localhost:5173
```

No database or `.env` needed: `dev:local` uses a throwaway in-memory MongoDB (downloaded on first run, about 100 MB) that resets whenever the server restarts.

To use a persistent database instead (a local `mongod` such as `mongodb://127.0.0.1:27017/arcade`, or a free Atlas cluster), copy `.env.example` to `.env`, set `MONGODB_URI` and `SESSION_SECRET`, and run `npm run dev`.

## Roles and the admin account

| Role | Who | Can see |
| --- | --- | --- |
| Visitor | not signed in | Home, Games (and playing them), Sign in / Sign up |
| User | any signed-in account | everything above + Leaderboard, About Us, Contact, Profile |
| Admin | accounts with role `admin` | everything above + Dashboard (`/dashboard`) |

On startup the server creates an admin account if it doesn't exist yet. Locally (and on throwaway PR previews) that is **`ReachnidAdmin` / `admin123`**. That password is public, so a production server with a real database never uses it: set `DEFAULT_ADMIN_PASSWORD` (and optionally `DEFAULT_ADMIN_NAME`) in Render's environment, or `DEFAULT_ADMIN=off` to skip it. If an admin created earlier still has `admin123`, the server prints a `SECURITY` warning on startup until its password is changed on the Profile page. An existing account is never changed. Admins can make other users admins from the Dashboard.

To change an existing admin's password from the command line (for example on the live database, by pointing `MONGODB_URI` at it), run `NEW_ADMIN_PASSWORD=<new password> node server/reset-admin-password.js <admin-name> <database-name>`. The database name must match the one in `MONGODB_URI`, and only an existing admin is changed. Signed-in admins can also change their own password on the Profile page.

The Contact page saves each message to the database; admins read them, mark them read and delete them in the **Messages** panel on the Dashboard.

## Security

- Sign-in uses an `httpOnly`, `SameSite=Lax` session cookie (`Secure` in production) with a fresh session id at every sign-in; passwords are bcrypt-hashed.
- Repeated wrong passwords, sign-ups, contact messages, score submissions, account changes and page-view tracking are rate limited (`server/middleware/rate_limit.js`); over the limit the API answers `429`.
- Every response carries browser security headers, including a Content Security Policy for the site (`server/middleware/security_headers.js`).
- Uploaded avatar photos are checked by their bytes (PNG, JPEG or WebP only) and served with `nosniff`.
- A game's `server.js` hook and `tests/` folder are never served to browsers.

The Dashboard shows site traffic (page views, unique visitors, sign-ups and plays per day for the last 30 days), a diagram of the MongoDB collections with live counts, and user management.

## Demo admin (manual seed)

For a persistent demo database, set `MONGODB_URI`, `DEMO_ADMIN_NAME` and `DEMO_ADMIN_PASSWORD` in your ignored `.env` file (use a unique password of at least 12 characters, at most 72 UTF-8 bytes). Run `node server/seed-admin.js <database-name>` manually, then sign in normally. The database name argument must match the connected database; the script creates a new admin, never promotes an existing regular user or resets an existing admin's password. It does not run on startup or in PR previews. Use a dedicated demo database, not production, unless you deliberately intend to create an admin there. Never commit credentials.

## Scripts

- `npm run dev:local` — Express on :3000 and Vite on :5173 on a throwaway in-memory database. Open http://localhost:5173.
- `npm run dev` — the same, using the database in `.env`.
- `npm test` — every test with Node's built-in runner; no database needed. `npm run test:platform` runs only `server/tests/*.test.js`, `npm run test:games` only each game's `tests/*.cjs`.
- `npm run build` — build the client to `client/dist`.
- `npm run test:smoke` — after a build, boots the real server on an in-memory database and checks the site, every game, registration, scores and matches.
- `npm start` — Express only, serving `client/dist` on :3000.
- `npm run format` — format the code with Prettier (`npm run format:check` only reports).

## Notes

- `games/package.json` only marks game files as CommonJS so the games' Node tests (and server hooks) can use `require` despite the root `"type": "module"`.
- A game's tests can be run alone, e.g. `node --test games/scarab-21/tests/rules.cjs`. CI (`.github/workflows/ci.yml`) runs the tests, the build, the smoke test and a high-severity `npm audit` on every push and pull request.
- Hosting on Render + MongoDB Atlas is covered in [ARCHITECTURE.md](ARCHITECTURE.md#free-hosting-render--mongodb-atlas).
