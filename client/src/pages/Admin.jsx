// Admin.jsx - admin dashboard: site statistics, user management and a games overview
// Author: Reachnid Group
// Centennial College - Fall 2026

// URL: /admin. Only users with role "admin" can open it. In a dev build (npm run dev) anyone can
// open it as a preview, so the page can be worked on before admin roles exist.
//
// Data it reads:
//   GET    /api/games                     real - the game list
//   GET    /api/games/:slug/leaderboard   real - top players per game
//   GET    /api/admin/stats               planned ("Statistics API" card) -> { users, scores, matches, newUsers }
//   GET    /api/admin/users               planned ("User CRUD API" card)  -> [{ id, name, role, createdAt, scores }]
//   PATCH  /api/admin/users/:id           planned - body { role: 'admin' | 'player' }
//   DELETE /api/admin/users/:id           planned
// Until the planned routes exist, the page shows sample numbers and says so in a banner.

//=============================================================
//                          IMPORTS
//=============================================================

// import react hooks & the router
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

// import the API helper
import { api } from '../utils/api.js';

//=============================================================
//                          SETTINGS
//=============================================================

// most leaderboard rows the server returns per game
const BOARD_LIMIT = 100;

// shown while the admin API isn't built yet
const SAMPLE_STATS = { users: 128, scores: 2417, matches: 312, newUsers: 14 };
const SAMPLE_USERS = [
  { id: 's1', name: 'James', role: 'admin', createdAt: '2026-10-02T12:00:00Z', scores: 86 },
  { id: 's2', name: 'Lex', role: 'admin', createdAt: '2026-10-03T12:00:00Z', scores: 41 },
  { id: 's3', name: 'PixelPilot', role: 'player', createdAt: '2026-11-12T12:00:00Z', scores: 133 },
  { id: 's4', name: 'NeonNova', role: 'player', createdAt: '2026-11-18T12:00:00Z', scores: 72 },
  { id: 's5', name: 'Bytewolf', role: 'player', createdAt: '2026-11-21T12:00:00Z', scores: 19 },
  { id: 's6', name: 'QuietQuasar', role: 'player', createdAt: '2026-11-29T12:00:00Z', scores: 4 },
];

//=============================================================
//                          HELPERS
//=============================================================

// "2026-11-21T…" -> "21 Nov 2026"
const formatDate = (d) =>
  new Date(d).toLocaleDateString('en-CA', { day: 'numeric', month: 'short', year: 'numeric' });

// 2417 -> "2,417"
const formatNum = (n) => (typeof n === 'number' ? n.toLocaleString('en-CA') : n);

//=============================================================
//                         COMPONENT
//=============================================================

// admin dashboard - `user` is the signed-in user (null for guests)
const Admin = ({ user }) => {
  const isAdmin = user?.role === 'admin';
  const preview = !isAdmin && import.meta.env.DEV;

  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState(null);
  const [games, setGames] = useState(null);
  const [sample, setSample] = useState(false); // true when we fell back to sample data
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');

  // load everything once the page is allowed to show
  useEffect(() => {
    if (!isAdmin && !preview) return;

    // statistics + users (planned API - fall back to sample data when it isn't there)
    Promise.all([api('GET', '/admin/stats'), api('GET', '/admin/users')]).then(([s, u]) => {
      const ok = s.status === 200 && u.status === 200 && Array.isArray(u.data);
      setSample(!ok);
      setStats(ok ? s.data : SAMPLE_STATS);
      setUsers(ok ? u.data : SAMPLE_USERS);
    });

    // games + each game's leaderboard (real API)
    api('GET', '/games').then(async (r) => {
      const list = r.status === 200 ? r.data : [];
      const withBoards = await Promise.all(
        list.map(async (g) => {
          const b = await api('GET', `/games/${g.slug}/leaderboard?limit=${BOARD_LIMIT}`);
          const rows = b.status === 200 && Array.isArray(b.data) ? b.data : [];
          return { ...g, players: rows.length, top: rows[0] || null };
        }),
      );
      setGames(withBoards);
    });
  }, [isAdmin, preview]);

  // users matching the search box
  const shownUsers = useMemo(() => {
    if (!users) return null;
    const q = query.trim().toLowerCase();
    return q ? users.filter((u) => u.name.toLowerCase().includes(q)) : users;
  }, [users, query]);

  // make a user an admin, or turn an admin back into a player
  async function toggleRole(u) {
    const role = u.role === 'admin' ? 'player' : 'admin';
    if (!sample) {
      const r = await api('PATCH', `/admin/users/${u.id}`, { role });
      if (r.status !== 200) return setNotice(`Couldn’t change ${u.name}’s role.`);
    }
    setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, role } : x)));
    setNotice(`${u.name} is now ${role === 'admin' ? 'an admin' : 'a player'}.`);
  }

  // delete a user after asking
  async function removeUser(u) {
    if (!window.confirm(`Delete ${u.name}? Their account and scores will be removed.`)) return;
    if (!sample) {
      const r = await api('DELETE', `/admin/users/${u.id}`);
      if (r.status !== 200 && r.status !== 204) return setNotice(`Couldn’t delete ${u.name}.`);
    }
    setUsers((list) => list.filter((x) => x.id !== u.id));
    setNotice(`${u.name} was deleted.`);
  }

  // guests and players can't see the dashboard
  if (!isAdmin && !preview) {
    return (
      <main className="page-main">
        <section className="content-panel admin-locked">
          <h1>Admins only</h1>
          <p>You need an admin account to open the dashboard.</p>
          <Link className="game-button" to={user ? '/' : '/login'}>
            {user ? 'Back to home' : 'Sign in'}
          </Link>
        </section>
      </main>
    );
  }

  const statCards = stats && [
    {
      label: 'Registered users',
      value: stats.users,
      hint: `+${formatNum(stats.newUsers)} this week`,
    },
    { label: 'Games live', value: games ? games.length : '…', hint: 'Folders in games/' },
    { label: 'Scores submitted', value: stats.scores, hint: 'All single-player games' },
    { label: 'Matches played', value: stats.matches, hint: 'Online multiplayer' },
  ];

  return (
    <main className="page-main admin-page">
      {/* heading */}
      <section className="page-intro">
        <span className="eyebrow">REACHNID / ADMIN</span>
        <h1>Admin Dashboard</h1>
        <p>Keep an eye on the arcade: players, games and activity in one place.</p>
      </section>

      {/* banners */}
      {preview && (
        <p className="admin-banner">
          Preview mode: you’re not an admin, but dev builds show this page so it can be worked on.
        </p>
      )}
      {sample && (
        <p className="admin-banner admin-banner-warn">
          Sample data: user numbers and the user list are placeholders until the admin API is ready.
          Games and leaderboards below are live.
        </p>
      )}

      {/* statistics */}
      <ul className="admin-stats" aria-label="Site statistics">
        {statCards
          ? statCards.map((c) => (
              <li key={c.label}>
                <span className="admin-stat-label">{c.label}</span>
                <strong>{formatNum(c.value)}</strong>
                <span className="admin-stat-hint">{c.hint}</span>
              </li>
            ))
          : [0, 1, 2, 3].map((i) => <li key={i} className="admin-skeleton" aria-hidden="true" />)}
      </ul>

      <div className="admin-grid">
        {/* users */}
        <section className="content-panel" aria-labelledby="admin-users-heading">
          <div className="panel-heading">
            <div>
              <h2 id="admin-users-heading">Users</h2>
              <p>Change roles or remove accounts</p>
            </div>
            <input
              className="admin-search"
              type="search"
              placeholder="Search users"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search users"
            />
          </div>

          {notice && (
            <p className="admin-notice" role="status">
              {notice}
            </p>
          )}

          {shownUsers === null ? (
            <p>Loading…</p>
          ) : shownUsers.length === 0 ? (
            <p>No users match “{query}”.</p>
          ) : (
            <div className="table-scroll">
              <table className="score-table admin-table">
                <thead>
                  <tr>
                    <th scope="col">User</th>
                    <th scope="col">Role</th>
                    <th scope="col">Joined</th>
                    <th scope="col" className="numeric">
                      Scores
                    </th>
                    <th scope="col" className="numeric">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {shownUsers.map((u) => (
                    <tr key={u.id}>
                      <td>
                        <span className="player-cell">
                          <span className="player-avatar">{u.name[0]}</span>
                          <strong>{u.name}</strong>
                        </span>
                      </td>
                      <td>
                        <span className={`role-badge ${u.role === 'admin' ? 'is-admin' : ''}`}>
                          {u.role === 'admin' ? 'Admin' : 'Player'}
                        </span>
                      </td>
                      <td>{formatDate(u.createdAt)}</td>
                      <td className="numeric">{formatNum(u.scores)}</td>
                      <td className="numeric">
                        <span className="admin-actions">
                          <button type="button" className="admin-btn" onClick={() => toggleRole(u)}>
                            {u.role === 'admin' ? 'Make player' : 'Make admin'}
                          </button>
                          <button
                            type="button"
                            className="admin-btn admin-btn-danger"
                            onClick={() => removeUser(u)}
                            disabled={u.id === user?.id}
                            title={u.id === user?.id ? 'You can’t delete yourself' : undefined}
                          >
                            Delete
                          </button>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* games overview */}
        <section className="content-panel" aria-labelledby="admin-games-heading">
          <div className="panel-heading">
            <div>
              <h2 id="admin-games-heading">Games</h2>
              <p>Leaderboard activity per game</p>
            </div>
            {games && <span className="panel-tag">{games.length} games</span>}
          </div>

          {games === null ? (
            <p>Loading…</p>
          ) : (
            <ul className="admin-games">
              {games.map((g) => (
                <li key={g.slug}>
                  {g.thumbnail ? (
                    <img className="admin-game-art" src={g.thumbnail} alt="" />
                  ) : (
                    <span className="admin-game-art game-art-blank" aria-hidden="true">
                      {g.title[0]}
                    </span>
                  )}
                  <div className="admin-game-info">
                    <Link to={`/play/${g.slug}`}>{g.title}</Link>
                    <span>
                      {g.mode === 'match' ? 'Online' : 'Single player'} ·{' '}
                      {g.players
                        ? `${g.players}${g.players === BOARD_LIMIT ? '+' : ''} on the board`
                        : 'No scores yet'}
                    </span>
                  </div>
                  <div className="admin-game-top">
                    {g.top ? (
                      <>
                        <strong>{formatNum(g.top.score)}</strong>
                        <span>{g.top.name}</span>
                      </>
                    ) : (
                      <span>-</span>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </main>
  );
};

//=============================================================
//                          EXPORTS
//=============================================================

export default Admin;
