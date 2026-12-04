# Arcade — architecture

_Author: Reachnid Group_

How the site, the API and the SDK fit together. **You don't need this to add a game:** start with [GAMES.md](GAMES.md). Read this when you change the server, the client or the SDK, or when you build an online multiplayer game.

A small MERN site that hosts web games made by a group of classmates. Players log in, play, and their scores are recorded. One game (Automate) is two-player online.

Design principles: keep it simple (no TypeScript, CSS framework, state library, WebSockets or Docker); games are static folders, so adding one never requires editing server or client code; everything is served from one origin by one Express process, so there is no CORS configuration.

## Layout

```
arcade/
  package.json          one package for server and client
  .env.example          MONGODB_URI, SESSION_SECRET, PORT
  vite.config.js        root: 'client'; dev proxy for /api, /games, /sdk -> http://localhost:3000
  ARCHITECTURE.md  GAMES.md  README.md
  .prettierrc.json      code style (npm run format)
  .github/workflows/ci.yml   runs npm test, npm run build, the smoke test and npm audit on every PR
  .github/pull_request_template.md
  sdk/arcade.js         what games include
  games/
    _template/          the starter game
    2048/  automate/  boarded-up/  crowns-and-bones/  doors/  mern-stacker/  retro-paddle/  scarab-21/  snake/
                        (a game folder may add server.js: see "Game server hooks",
                         and thumbnail.svg/png for its card on the Games page)
  server/
    server.js           app setup, static serving, starts listening
    memory-db.js        throwaway in-memory MongoDB (dev:local, smoke test, PR previews)
    prefetch-mongod.js  build step: downloads mongod for PR previews only
    smoke.js            boots the real server and checks the site loads (npm run test:smoke)
    models/             user_model.js  score_model.js  match_model.js
    controllers/        auth_controller.js  game_controller.js  match_controller.js (request handlers)
    routes/             auth_routes.js  game_routes.js  match_routes.js (URL -> controller)
    middleware/         auth_middleware.js (requireAuth)
    utils/              game_catalog.js (reads games/*/game.json, loads optional games/*/server.js hooks)
    tests/              *.test.js
  client/
    index.html
    public/img/         REACHNID logos (light and dark)
    src/main.jsx  App.jsx
    src/components/     Navbar.jsx  ArcadeMachine.jsx
    src/hooks/          useSettings.js (light/dark, font size, theme colour)
    build-plugins/      settings-css.js  color.js (Vite plugin behind the theme colour and font size)
    src/pages/          Home.jsx  Games.jsx  Play.jsx  Leaderboard.jsx  Auth.jsx  About.jsx  Contact.jsx
    src/styles/         site.css  reachnid.css  pages.css  auth.css
    src/utils/          api.js  bridge.js (the site half of the SDK)
```

Dependencies: `express`, `mongoose`, `express-session`, `connect-mongo`, `bcryptjs`, `dotenv`; `react`, `react-dom`, `react-router-dom`; dev: `vite`, `@vitejs/plugin-react`, `concurrently`, `mongodb-memory-server-core` (so nobody needs a database to run the site), `prettier`. Keep it that way unless there is a good reason.

Scripts:

- `npm run dev` — Express on 3000 (`node --watch server/server.js`) and Vite on 5173 together, using the database in `.env`. Developers open `http://localhost:5173`.
- `npm run dev:local` — the same, with `--memory-db`: a throwaway in-memory database, no `.env` needed. Data resets whenever the server restarts.
- `npm test` — `test:platform` then `test:games`, with Node's built-in runner (no database needed).
- `npm run test:platform` — `server/**/*.test.js` only; `npm run test:games` — every `games/*/tests/*.cjs`.
- `npm run build` — Vite build to `client/dist`.
- `npm run test:smoke` — after a build, starts the real server on an in-memory database and checks the health check, client, SDK, every game, registration, scores and match creation. Not part of `npm test`, because its first run downloads mongod.
- `npm start` — Express only, serving `client/dist`.

## Free hosting: Render + MongoDB Atlas

The root [`render.yaml`](render.yaml) creates one **Free** Render web service in Virginia. Express serves the React build, API, games and SDK from the same HTTPS origin. Render generates `SESSION_SECRET`, supplies `PORT`, and deploys updates from `master` after CI passes.

1. In [MongoDB Atlas](https://cloud.mongodb.com/), create a **Free (M0)** cluster, preferably on AWS in Northern Virginia (`us-east-1`). Create a database user with `readWrite` access to the `arcade` database.
2. Copy the cluster's **Drivers** connection string, replace the username/password placeholders, and set the database name to `arcade`: `mongodb+srv://<username>:<password>@<cluster-host>/arcade?retryWrites=true&w=majority`. URL-encode special characters in the username and password. Keep the completed URI out of Git.
3. In [Render](https://dashboard.render.com/), choose **New → Blueprint**, connect this repository and select `master`. Review that the service uses the **Free** plan, then enter the connection string as `MONGODB_URI`.
4. Once the service exists, copy its outbound IP ranges from **Connect → Outbound** into Atlas's **Network Access** IP access list. Allow all listed ranges so the connection survives Render's routing changes. If the first deploy fails before the allowlist is ready, redeploy after saving it.
5. Open the assigned `https://…onrender.com` URL. `/healthz` should return `{"status":"ok"}`. Register, refresh to check that your login persists, then play a game and check its leaderboard. Use two accounts to check an Automate match.

Free Render services sleep after 15 minutes without incoming traffic and can take about a minute to wake up. Leave payment details unset for a strictly free setup: if included bandwidth or build minutes run out, Render suspends the relevant service or builds instead of billing overages. Atlas Free clusters do not expire. See [Render's free limits](https://render.com/docs/free) and [Atlas Free setup](https://www.mongodb.com/docs/atlas/tutorial/deploy-free-tier-cluster/).

### Throwaway database

`server/server.js` uses an in-memory MongoDB (`server/memory-db.js`) instead of `MONGODB_URI` when it is started with `--memory-db` or when Render sets `IS_PULL_REQUEST=true`. `SESSION_SECRET` is optional in that mode. The mongod binary downloads on first use into `node_modules/.cache/mongodb-memory-server`; CI caches it, and Render's build runs `server/prefetch-mongod.js`, which downloads it only for previews. Production never loads the package.

### PR previews

Keep PR previews **Off** on the production service. To set up previews, create a separate Render Blueprint from the `master` branch using `render.preview.yaml` as its **Blueprint Path**. Review the plan for a single new Free web service before applying it.

The preview service uses **Manual** mode. A maintainer can request a preview using the `render-preview` label. Render also accepts `[render preview]` in a PR title, and whether outside forks can trigger a preview is unverified. New commits on a previewed PR redeploy its temporary instance until the PR closes or merges.

The preview service and its PR instances run with a throwaway MongoDB. Render copies the base service's settings into new PR instances, so keep production credentials, secret files and shared environment groups off the preview service. A preview's data is lost whenever it sleeps or redeploys. The preview service and its PR instances share the workspace's 750 monthly Free instance hours with production.

## Static serving (server/server.js)

Mount in this order:

1. `express.json({ limit: '100kb' })`, then the session middleware.
2. `/api` → the routers. Unknown `/api/*` → `404 {"error":"Not found"}`.
3. `/sdk` → `express.static('sdk')`.
4. `/games` → `express.static('games')`. A missing file under `/games` or `/sdk` must return 404, **not** the React page.
5. `express.static('client/dist')`, then a fallback that sends `client/dist/index.html` for any other GET.

Sessions: `express-session` with `connect-mongo`, secret from `SESSION_SECRET`, cookie `httpOnly`, `sameSite: 'lax'`, 30 days, `saveUninitialized: false`. The session stores only `userId`.

## Game registry (server/utils/game_catalog.js)

On each request to the games endpoints, read the `games/` directory (no caching, so a new folder shows up on refresh). A folder is a game when:

- its name matches `^[a-z0-9][a-z0-9-]*$` (this deliberately skips `_template`), and
- it contains `index.html` and a `game.json` that parses.

`game.json` fields and defaults:

| Field | Type | Default |
|---|---|---|
| `title` | string | the folder name |
| `description` | string | `""` |
| `mode` | `"score"` or `"match"` | `"score"` |
| `maxPlayers` | `2` or `4` (match games only) | `2` |
| `scoreOrder` | `"desc"` or `"asc"` | `"desc"` |
| `width`, `height` | number | 800, 600 |

A folder with a broken `game.json` is skipped and logged with `console.warn`; it must not crash the server. The game object returned by the API is these fields plus `slug`.

## Data (server/models/)

```
User   { name, nameLower (unique index), passwordHash, role ('user' or 'admin', default 'user'), createdAt,
         avatarIcon, avatarColor (preset ids or null), avatarPhoto: Buffer (select: false), avatarPhotoType,
         avatarVersion }
Score  { user: ObjectId, game: slug string, score: Number, meta: Mixed, createdAt }      index { game, score }
Match  { game: slug string, players: [ObjectId] (1 to maxPlayers, max 4), status: 'waiting'|'active'|'done',
         turn: 0|1|2|3, state: Mixed (default null), winner: 0|1|2|3|null, version: Number (default 0),
         createdAt, updatedAt }                                                         index { game, status }
Visit  { path, role: 'visitor'|'user'|'admin' (from the session), visitor: random browser id, at }
         index { at } with a 90-day TTL, so old page views delete themselves
Message { name (max 100), email (max 254), message (max 2000), user: ObjectId, read: Boolean, createdAt }
         index { createdAt: -1 } - contact form submissions, read on the Dashboard
```

The server creates a default admin on startup when it is missing (`server/utils/default_admin.js`:
`ReachnidAdmin` / `admin123`, or `DEFAULT_ADMIN_NAME` / `DEFAULT_ADMIN_PASSWORD`; `DEFAULT_ADMIN=off` disables it).
A production server on a real database never creates it with the public `admin123` (it needs `DEFAULT_ADMIN_PASSWORD`),
and warns on startup if an existing admin of that name still accepts `admin123`.
Page access by role (visitor / user / admin) is decided in `client/src/utils/roles.js` and
`client/src/components/RequireRole.jsx`; admin data is always checked again on the server.

## API

All bodies are JSON. Every error is `{ "error": "<short human message>" }` with the status shown. "Auth" means a logged-in session is required, otherwise `401`.

### Auth

| Request | Success | Errors |
|---|---|---|
| `POST /api/auth/register` `{name, password}` | `201 {id, name, role, avatar}` and logs in | `400` name not `^[A-Za-z0-9_]{3,20}$` or password shorter than 6 characters or longer than 72 UTF-8 bytes; `409` name taken (compare case-insensitively) |
| `POST /api/auth/login` `{name, password}` | `200 {id, name, role, avatar}` | `401` for any wrong name or password, same message for both |
| `POST /api/auth/logout` | `204` | — |
| `GET /api/me` | `200 {user: {id, name, role, avatar}}` or `200 {user: null}` | — |

Hash with `bcryptjs`, cost 10. Never return `passwordHash`.

### User accounts

Registration creates accounts; the following routes manage them. All profile responses contain `{id, name, role, createdAt, avatar}` (never a hash, normalized username or photo bytes). `avatar` is `{icon, color, photo}`: `icon` and `color` are preset ids (lists in `server/utils/user_service.js` and `client/src/utils/avatars.js`) or `null` for the first letter on the theme colour; `photo` is a URL like `/api/users/<id>/avatar?v=3` or `null`, and wins over the icon when set.

| Request | Success | Errors |
|---|---|---|
| `GET /api/users/me` (auth) | `200` profile | `401`, `404` |
| `PUT /api/users/me` (auth), body `{name?, currentPassword?, newPassword?}` | `200` updated profile | `400` invalid or unknown fields; `401` no session; `403` incorrect/missing current password; `409` name taken or concurrent change |
| `PUT /api/users/me/avatar` (auth), body `{icon?, color?, photo?}` | `200` updated profile; `photo` is a `data:image/...;base64,` URL to upload or `null` to remove | `400` unknown field, icon or colour, or the bytes are not PNG/JPEG/WebP (checked from the bytes, never the claimed type); `413` photo over 64 KB |
| `GET /api/users/:id/avatar` (auth) | `200` the photo, with `nosniff` and a year-long cache (the `?v=` changes on each upload) | `401`; `404` no photo |
| `DELETE /api/users/me` (auth) | `204` removes account and related scores/matches, ends current session | `401`, `404`; `409` you are the last admin |
| `GET /api/users` (admin) | `200 [{id, name, role, createdAt, avatar, scores}, ...]` sorted by username; scores is the submission count | `403` |

An update must supply a name or new password. New passwords use bcrypt with the current password verified first; the password limit is 72 UTF-8 bytes. Role changes are not accepted. Other sessions become unusable after deletion because authenticated routes check account existence. Password changes do not revoke other sessions. Deletion uses the same non-transactional cleanup as admin moderation (see below).

The user route tests in `server/users-smoke.js` use real MongoDB and session cookies in a temporary database via `npm run test:smoke`.

### Contact

| Request | Success | Errors |
|---|---|---|
| `POST /api/contact` (auth) `{name, email, message}` | `201 {ok: true}` — stored for the admins' Messages panel | `400` a field missing, too long, or a malformed email; `401`; `429` more than 5 sent in 10 minutes (rejected attempts don't count) |

### Admin moderation

All paths under `/api/admin` require a current database user with role `admin`. Guests, regular users and deleted or demoted accounts receive `403`, even if they still have an old session cookie. Authenticated write routes also check that the session's user still exists.

| Request | Success | Errors |
|---|---|---|
| `GET /api/admin/dashboard` | `200 {generatedAt, database, breakdowns, traffic}` — collections with counts, sizes and fields; users by role, matches by status, plays by game; 30 days of views, visitors, sign-ups and plays (see `dashboard_controller.js`) | `403` |
| `PATCH /api/admin/users/:id` | `200 {id, name, role, createdAt}` — body `{role: 'user'\|'admin'}` | `400`, `403`, `404`; `409` demoting the last admin |
| `DELETE /api/admin/users/:id` | `204` — deletes the account and its scores and matches | `403`, `404`; `409` it is the last admin |
| `DELETE /api/admin/scores/:id` | `204` — deletes a score | `403`, `404` |
| `GET /api/admin/messages` | `200 [{id, name, email, message, read, createdAt, userId}, ...]` — newest 200 contact messages | `403` |
| `PATCH /api/admin/messages/:id` | `200` the message — body `{read: true\|false}` | `400`, `403`, `404` |
| `DELETE /api/admin/messages/:id` | `204` — deletes a message | `403`, `404` |
| `DELETE /api/admin/matches/:id` | `204` — deletes any match | `403`, `404` |

Deleting an account deletes every match it played in, finished ones included, so opponents lose those wins and losses from their record. Later reads and writes of those matches return `404`. No result is awarded. Account deletion involves separate database operations, not a transaction; a database failure or an already-running request may leave related records behind. No filesystem game deletion or role-changing API is provided by this card.

### Statistics

| Request | Success | Errors |
|---|---|---|
| `GET /api/stats/me` (auth) | `200 {gamesPlayed, uniqueGamesPlayed, bestScores, matchWins, matchLosses, matchDraws}` | `401` |
| `POST /api/visits` | `204` — body `{path, visitor}`; records a page view for the dashboard. The role comes from the session | `400` bad path or visitor id |
| `GET /api/stats` (admin) | `200 {users, scores, matches, newUsers, mostPlayedGame}` | `403` |

Personal statistics count one play per submitted score and one per completed match involving the user; waiting and active matches do not count. `uniqueGamesPlayed` is the number of distinct game slugs across those records. `bestScores` is an array of `{game, score}` rows, sorted by slug, with the best submitted score according to the game's current `scoreOrder` (lowest for ascending games, highest otherwise). For removed games with unknown score order the score is `null`. Match wins and losses use the winning player seat, including four-player matches. Draws are separate; a malformed winner is not counted as a win or loss. Empty accounts return zero counts and an empty array.

Admin counts include every stored user, score and match, including unfinished matches. `newUsers` counts registrations in the previous rolling seven days. `mostPlayedGame` is `{game, plays}`, based on submitted scores plus completed matches counted once per match (not once per participant); ties use ascending game slug and no activity returns `null`.

These are recorded-activity statistics, not a count of every gameplay session. Local play without submitted scores is not tracked, deleted records are not counted, and scores or match results may be client-reported under the existing game rules. Counts are live queries, not a transactional snapshot. Real MongoDB route tests in `server/stats-smoke.js` run in the existing smoke stage.

### Games and scores

| Request | Success | Errors |
|---|---|---|
| `GET /api/games` | `200 [game, ...]` sorted by title | — |
| `GET /api/games/:slug` | `200 game` | `404` |
| `POST /api/games/:slug/scores` `{score, meta?}` (auth) | `201 {ok: true}` | `404` unknown game; `400` if `score` is not a finite number or `meta` serialises to more than 2000 characters |
| `GET /api/games/:slug/leaderboard?limit=10` | `200 [{name, score, at, avatar}, ...]` | `404` |

Leaderboard rules (limit clamped to 1–100):

- `mode: "score"` — each user appears once with their best score. Best means highest for `desc`, lowest for `asc`. Ties: earlier `createdAt` first. `at` is when that score was set.
- `mode: "match"` — each user appears once; `score` is the number of `done` matches of this game they won; highest first; `at` is their latest win. Users with no wins are left out.

### Matches

A match is a shared JSON blob with a version number and a turn. The platform does not know any game's rules; a game that needs the server to enforce them provides a server hook (see "Game server hooks" below).

The match object returned everywhere (two-player Automate example; four-player matches include up to four entries in `players`):

```json
{
  "id": "…", "game": "automate",
  "players": [{"id": "…", "name": "ann"}, {"id": "…", "name": "bob"}],
  "status": "active", "turn": 0, "state": {}, "winner": null, "version": 3,
  "you": 0, "blocked": null, "actions": []
}
```

`blocked` is a message from the game's hook when the match cannot continue as saved (otherwise `null`). `actions` lists the named actions the game currently offers the requester, as `{name, label, confirm?}`; it is always empty for spectators.

`you` is the requester's index in `players` (0–1 for two-player games, 0–3 for four-player games), or `null` for spectators and guests. `players[0]` is always the creator.

| Request | Success | Errors |
|---|---|---|
| `GET /api/games/:slug/matches` | `200 [match, ...]` — `waiting` matches, plus `active` matches the requester is in; newest first, max 50 | `404` |
| `POST /api/games/:slug/matches` (auth) | `201 match` — `players: [me]`, `waiting`, `turn 0`, `state null`, `version 0` | `404`; `400` if the game's mode is not `match` |
| `POST /api/matches/:id/join` (auth) | `200 match` — adds me in the next seat, `version + 1`; stays `waiting` until `maxPlayers` joins, then becomes `active`. If already joined, return unchanged. | `404`; `409` full or concurrent join conflict |
| `GET /api/matches/:id` | `200 match` (no auth needed) | `404` |
| `PUT /api/matches/:id` `{version, state, turn, result?}` (auth) | `200 match` | see below |
| `POST /api/matches/:id/actions/:action` `{version}` (auth) | `200 match` — runs a named action from the game's hook (for example Automate's `restart-draft`), `version + 1`. Any player in the match may call it. | `404`; `403` not a player; `409 {error, match}` if `version` is stale or the game does not currently offer that action |

`PUT` checks, in order:

1. `404` if the match does not exist. `403` if the requester is not one of the players. `404` if the match's game folder no longer exists.
2. `409 {error, match}` (including the current match object) if `status` is not `active`, the game's hook reports the match as `blocked`, the requester's index is not the current turn (as returned by the hook's `view`, if any), or `version` does not equal `match.version`.
3. `400` if `turn` is not an occupied player seat (0 through `players.length - 1`), if `state` serialises to more than 64,000 characters, or if `result` is present and `result.winner` is not an occupied seat or `null`.
4. If the game has a hook with `validateUpdate`, it decides what is saved, including any result; `null` means `400 invalid-update`.
5. Otherwise store `state` and `turn`, add 1 to `version`. If `result` is present, also set `winner` and `status: 'done'`.

Make the write atomic: `findOneAndUpdate` filtered on `_id`, `version`, `status: 'active'`; if it matches nothing, answer `409` with the current match. Join also filters on `status: 'waiting'` and `version`, preventing concurrent joins from overfilling a lobby.

#### Game server hooks

A game folder may contain `server.js` (CommonJS via `module.exports`, like the rest of `games/`). `server/utils/game_catalog.js` (`getGameServer`) loads it on first use and caches it; a hook that exists but fails to load makes the request fail rather than skip validation. Every export is optional:

| Export | Called | Returns |
|---|---|---|
| `view({state, turn, status})` | on every read of a match, and before every write | `{state, turn, blocked?}` — the state as players should see it; `blocked` is a message shown when play cannot continue |
| `validateUpdate(state, actor, {state, turn, result})` | on `PUT`, with the viewed current state and the writer's seat | the fields to `$set`, or `null` to refuse |
| `actions: { name: { label, confirm?, available({state, status}), run({state, status, actor}) } }` | `available` when presenting a match and before `run`; `run` on `POST /actions/:name` | `available` returns a boolean; `run` returns the fields to `$set`, or `null` |

`view` is not applied before actions: `available` and `run` receive the raw stored state, so an action that depends on migrated state must apply the same logic itself (Automate's `restart-draft` does).

Automate uses all three (`games/automate/server.js`): `view` migrates drafts saved under older rules and blocks ones it cannot continue, `validateUpdate` allows one legal placement or move at a time and computes the result from the position, and the `restart-draft` action clears a blocked draft. Deleting a game folder removes its hook with it; no platform code names a game.

Tests follow the same split. `npm run test:platform` (`server/**/*.test.js`) uses only fixture games that the tests create and delete themselves, never a real game from `games/`. Each game's own tests, including tests of its hook, live in `games/<slug>/tests/*.cjs` and run with `npm run test:games`. `npm test` runs both.

## Client

Routes with `react-router-dom`. `App.jsx` fetches `/api/me` once, keeps `user` in state, and renders `Navbar` on every page: the REACHNID logo, links to Home, Games, Leaderboard, About Us and Contact, then either a profile icon with "`<name>` · Log out" or "Sign in".

Display settings live on the Profile page (`/profile`): light/dark, font size and theme colour. `useSettings` writes them onto `<html>` (`data-theme`, `data-accent`, `--font-scale`) and remembers them in `localStorage`; a small script in `index.html` applies them before the page draws. Stylesheets are still written in plain purple and px: the Vite plugin `client/build-plugins/settings-css.js` rewrites each purple colour into `var(--acc-…, <purple>)` with blue/red/green/orange versions under `html[data-accent=…]`, and multiplies px font sizes by `--font-scale` (the navbar sets it back to 1).

`utils/api.js` is one function, `api(method, path, body)`, returning `{ status, data }` (same shape as `http` in `utils/bridge.js`).

Styles: `site.css` holds the base and Play page styles (its plain-element rules are wrapped in `:where()` so page classes always win); `reachnid.css` the navbar, About and Contact pages and the theme colours; `pages.css` the Games and Leaderboard pages; `auth.css` the sign-in page and the home page. Dark-mode rules key off `html[data-theme='dark']`.

**`/` Home** — welcome banner with the arcade machine and a "Browse games" button, then the three feature cards (Games, Connect, Leaderboard) linking to their pages.

**`/play` Games** — a card per game from `GET /api/games`: thumbnail (or the title's first letter), single player / online label, description and a Play button linking to `/play/<slug>`. (The list lives at `/play`, not `/games`, because `/games/*` is where Express serves the game folders.)

**`/leaderboard` Leaderboard** — a game picker and that game's top 10 from `GET /api/games/:slug/leaderboard` (best score, or wins for match games).

**`/login`, `/register`** — both show the sign-in page: a sign-in card, the arcade machine and a register card (username, password, confirm). On success set `user` and go to `/`. On failure show the `error` text in a `<p role="alert">`.

**`/about`, `/contact`** — the team cards, and a contact form that checks its fields (there is no contact endpoint yet).

**`/play/:slug` Play** — fetch the game (show "Game not found" on 404), then render:

1. `<h1>` title.
2. For `match` games only, the lobby (below).
3. The iframe: `<iframe src="/games/<slug>/" width height title>`. Give it a `key` of the slug, the match id (or `local`) and a reload counter, so it reloads when the match changes or when the dev "Reload game iframe" button is pressed. Attach the bridge in a `useEffect` exactly as the comment at the top of `bridge.js` shows.
4. If the user is a guest: `<p>Log in to save your score.</p>`
5. `<h2>Leaderboard</h2>` and a `<table>` (rank, name, score). Refetch it when the bridge calls `onScore`.

Lobby for `match` games. The current match comes from the `?match=<id>` query parameter.

- No `match` parameter: the iframe runs the game in local mode. Above it show a "New online match" button (guests see "Log in to play online" instead) and a list of matches from `GET /api/games/:slug/matches`, each with the host's name and a "Join" button (or "Resume" for the requester's own). Refresh the list every 5 seconds. New match → `POST`, then navigate to `?match=<id>`. Join → `POST …/join`, then navigate.
- With a `match` parameter: show one status line driven by the bridge's `onMatch` callback — for two-player games, "Waiting for an opponent" or "ann vs bob — in progress"; for four-player games, waiting displays the occupied seat count (e.g. "2/4") and active matches list all players. A finished match displays the winner or "draw". If the user is logged in, not in the match, and it is `waiting`, show a "Join this match" button. Always show a "Leave" link back to `/play/<slug>`. If the match is `blocked`, show the message, and show a button for each entry in `actions` (in the lobby list and on the match page).

**Dev shortcuts** — in `vite` dev mode only, `?dev=1` on the home, games or play page adds an iframe reload button and, on a waiting match, a "Copy invite link" button. They are not in production builds.

## Known limits

- Scores and results for other games rely on browser reports. Automate validates legal draft transitions, legal battle moves, and results, but the runner's browser still supplies the moves, so their Stockfish origin is unverified.
- Games share the site's origin, so a game could call the API directly. They are asked not to in `GAMES.md`.
- A game's `server.js` runs inside the Express process with full Node access (files, network, database, environment). Nothing sandboxes it; review is the only safeguard.
- Match updates arrive by polling every 1.5 seconds. No real-time transport.
- If the runner of an Automate battle closes their browser, the battle pauses until they return.
