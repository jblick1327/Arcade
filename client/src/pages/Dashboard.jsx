// Dashboard.jsx - admin dashboard: site traffic, the database, users and games
// Author: Reachnid Group
// Centennial College - Fall 2026

// URL: /dashboard (App.jsx only shows it to admins; the server checks every admin route too).
//
// Data it reads:
//   GET    /api/admin/dashboard           traffic for the last 30 days + the database diagram
//   GET    /api/stats                     totals and sign-ups this week
//   GET    /api/users                     every account with its score count
//   GET    /api/games                     the game list
//   GET    /api/games/:slug/leaderboard   top players per game
//   PATCH  /api/admin/users/:id           body { role: 'user' | 'admin' }
//   DELETE /api/admin/users/:id
//   GET    /api/admin/messages            contact form messages, newest first
//   PATCH  /api/admin/messages/:id        body { read: true | false }
//   DELETE /api/admin/messages/:id

//=============================================================
//                          IMPORTS
//=============================================================

// import react hooks & the router
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';

// import the API helper & the charts
import { api } from '../utils/api.js';
import { BarList, ColumnChart, LineChart, SegmentBar, formatNum } from '../components/Charts.jsx';
import DatabaseDiagram, { formatBytes } from '../components/DatabaseDiagram.jsx';
import Avatar from '../components/Avatar.jsx';

//=============================================================
//                          SETTINGS
//=============================================================

// most leaderboard rows the server returns per game
const BOARD_LIMIT = 100;

// chart colours (CSS variables in dashboard.css, checked for colour-blind safety in both themes)
const C1 = 'var(--series-1)';
const C2 = 'var(--series-2)';
const C3 = 'var(--series-3)';

//=============================================================
//                          HELPERS
//=============================================================

// "2026-11-21T…" -> "21 Nov 2026"
const formatDate = (d) =>
  new Date(d).toLocaleDateString('en-CA', { day: 'numeric', month: 'short', year: 'numeric' });

// "2026-12-04T15:04:…" -> "3:04 p.m."
const formatTime = (d) =>
  new Date(d).toLocaleTimeString('en-CA', { hour: 'numeric', minute: '2-digit' });

//=============================================================
//                         COMPONENT
//=============================================================

// admin dashboard - `user` is the signed-in admin
const Dashboard = ({ user }) => {
  const [board, setBoard] = useState(null); // GET /admin/dashboard
  const [stats, setStats] = useState(null); // GET /stats
  const [users, setUsers] = useState(null);
  const [games, setGames] = useState(null);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [notice, setNotice] = useState('');
  const [showTable, setShowTable] = useState(false);
  const [messages, setMessages] = useState(null); // GET /admin/messages
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [messageNotice, setMessageNotice] = useState('');

  // traffic, database, stats, users and messages - also used by the refresh button
  const load = useCallback(async () => {
    const [d, s, u, m] = await Promise.all([
      api('GET', '/admin/dashboard'),
      api('GET', '/stats'),
      api('GET', '/users'),
      api('GET', '/admin/messages'),
    ]);
    if (d.status !== 200 || s.status !== 200 || u.status !== 200 || m.status !== 200) {
      setError('Couldn’t load the dashboard. Check that you are still signed in as an admin.');
      return;
    }
    setError('');
    setBoard(d.data);
    setStats(s.data);
    setUsers(u.data);
    setMessages(m.data);
  }, []);

  useEffect(() => {
    load();

    // games + each game's leaderboard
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
  }, [load]);

  // users matching the search box
  const shownUsers = useMemo(() => {
    if (!users) return null;
    const q = query.trim().toLowerCase();
    return q ? users.filter((u) => u.name.toLowerCase().includes(q)) : users;
  }, [users, query]);

  // make a user an admin, or turn an admin back into a user
  async function toggleRole(u) {
    const role = u.role === 'admin' ? 'user' : 'admin';
    const r = await api('PATCH', `/admin/users/${u.id}`, { role });
    if (r.status !== 200) return setNotice(r.data?.error || `Couldn’t change ${u.name}’s role.`);
    setUsers((list) => list.map((x) => (x.id === u.id ? { ...x, role } : x)));
    setNotice(`${u.name} is now ${role === 'admin' ? 'an admin' : 'a user'}.`);
  }

  // delete a user after asking
  async function removeUser(u) {
    if (!window.confirm(`Delete ${u.name}? Their account, scores and matches will be removed.`))
      return;
    const r = await api('DELETE', `/admin/users/${u.id}`);
    if (r.status !== 204) return setNotice(r.data?.error || `Couldn’t delete ${u.name}.`);
    setUsers((list) => list.filter((x) => x.id !== u.id));
    setNotice(`${u.name} was deleted.`);
    load();
  }

  // mark a message as read or unread
  async function toggleRead(m) {
    const r = await api('PATCH', `/admin/messages/${m.id}`, { read: !m.read });
    if (r.status !== 200) return setMessageNotice(r.data?.error || 'Couldn’t update that message.');
    setMessages((list) => list.map((x) => (x.id === m.id ? r.data : x)));
    setMessageNotice('');
  }

  // delete a message after asking
  async function removeMessage(m) {
    if (!window.confirm(`Delete the message from ${m.name}? This can’t be undone.`)) return;
    const r = await api('DELETE', `/admin/messages/${m.id}`);
    if (r.status !== 204) return setMessageNotice(r.data?.error || 'Couldn’t delete that message.');
    setMessages((list) => list.filter((x) => x.id !== m.id));
    setMessageNotice(`The message from ${m.name} was deleted.`);
  }

  const unreadCount = messages ? messages.filter((m) => !m.read).length : 0;
  const shownMessages = messages && (unreadOnly ? messages.filter((m) => !m.read) : messages);

  const traffic = board?.traffic;
  const database = board?.database;
  const breakdowns = board?.breakdowns;

  const statCards = board &&
    stats && [
      { label: 'Page views', value: traffic.totals.views, hint: 'Last 30 days' },
      {
        label: 'Unique visitors',
        value: traffic.totals.visitors,
        hint: 'Last 30 days, by browser',
      },
      {
        label: 'Registered users',
        value: stats.users,
        hint: `+${formatNum(stats.newUsers)} this week`,
      },
      {
        label: 'Plays recorded',
        value: traffic.totals.plays,
        hint: 'Scores + finished matches, 30 days',
      },
    ];

  return (
    <main className="page-main admin-page dash">
      {/* heading */}
      <section className="page-intro dash-intro">
        <div>
          <span className="eyebrow">REACHNID / ADMIN</span>
          <h1>Dashboard</h1>
          <p>Live view of the arcade: who’s visiting, what’s in the database, and the players.</p>
        </div>
        <div className="dash-refresh">
          {board && <span>Updated {formatTime(board.generatedAt)}</span>}
          <button type="button" className="admin-btn" onClick={load}>
            Refresh
          </button>
        </div>
      </section>

      {error && <p className="admin-banner admin-banner-warn">{error}</p>}

      {/* headline numbers */}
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

      {/* ---------------- site traffic ---------------- */}
      <section className="content-panel" aria-labelledby="dash-traffic-heading">
        <div className="panel-heading">
          <div>
            <h2 id="dash-traffic-heading">Site traffic</h2>
            <p>Page views and unique visitors per day, last 30 days (UTC)</p>
          </div>
          <ul className="chart-legend" aria-label="Legend">
            <li>
              <i style={{ background: C1 }} /> Page views
            </li>
            <li>
              <i style={{ background: C2 }} /> Unique visitors
            </li>
          </ul>
        </div>

        {traffic ? (
          <>
            <LineChart
              data={traffic.days}
              label="Page views and unique visitors per day"
              series={[
                { key: 'views', label: 'Page views', color: C1, area: true },
                { key: 'visitors', label: 'Unique visitors', color: C2 },
              ]}
            />
            {traffic.totals.views === 0 && (
              <p className="chart-empty">
                No visits recorded yet - they appear as people open pages.
              </p>
            )}

            <button
              type="button"
              className="dash-table-toggle"
              onClick={() => setShowTable((v) => !v)}
            >
              {showTable ? 'Hide' : 'Show'} the numbers as a table
            </button>
            {showTable && (
              <div className="table-scroll dash-table">
                <table className="score-table">
                  <thead>
                    <tr>
                      <th scope="col">Day</th>
                      <th scope="col" className="numeric">
                        Views
                      </th>
                      <th scope="col" className="numeric">
                        Visitors
                      </th>
                      <th scope="col" className="numeric">
                        Sign-ups
                      </th>
                      <th scope="col" className="numeric">
                        Plays
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...traffic.days].reverse().map((d) => (
                      <tr key={d.day}>
                        <td>{d.day}</td>
                        <td className="numeric">{formatNum(d.views)}</td>
                        <td className="numeric">{formatNum(d.visitors)}</td>
                        <td className="numeric">{formatNum(d.signups)}</td>
                        <td className="numeric">{formatNum(d.plays)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="dash-row">
              <div>
                <h3 className="dash-subhead">Who’s visiting</h3>
                <SegmentBar
                  label="Page views by audience"
                  parts={[
                    { label: 'Visitors', value: traffic.byRole.visitor, color: C1 },
                    { label: 'Users', value: traffic.byRole.user, color: C2 },
                    { label: 'Admins', value: traffic.byRole.admin, color: C3 },
                  ]}
                />
              </div>
              <div>
                <h3 className="dash-subhead">Top pages</h3>
                <BarList
                  color={C1}
                  rows={traffic.topPages.map((p) => ({ label: p.path, value: p.views }))}
                  empty="No page views yet"
                />
              </div>
            </div>
          </>
        ) : (
          <div className="admin-skeleton dash-chart-skeleton" aria-hidden="true" />
        )}
      </section>

      {/* ---------------- activity ---------------- */}
      <div className="dash-two">
        <section className="content-panel" aria-labelledby="dash-signups-heading">
          <div className="panel-heading">
            <div>
              <h2 id="dash-signups-heading">Sign-ups</h2>
              <p>New accounts per day</p>
            </div>
            {traffic && (
              <span className="panel-tag">{formatNum(traffic.totals.signups)} in 30 days</span>
            )}
          </div>
          {traffic ? (
            <ColumnChart
              data={traffic.days}
              valueKey="signups"
              name="Sign-ups"
              color={C1}
              label="Sign-ups per day"
            />
          ) : (
            <div className="admin-skeleton dash-chart-skeleton" aria-hidden="true" />
          )}
        </section>

        <section className="content-panel" aria-labelledby="dash-plays-heading">
          <div className="panel-heading">
            <div>
              <h2 id="dash-plays-heading">Plays</h2>
              <p>Scores submitted + matches finished per day</p>
            </div>
            {traffic && (
              <span className="panel-tag">{formatNum(traffic.totals.plays)} in 30 days</span>
            )}
          </div>
          {traffic ? (
            <ColumnChart
              data={traffic.days}
              valueKey="plays"
              name="Plays"
              color={C1}
              label="Plays per day"
            />
          ) : (
            <div className="admin-skeleton dash-chart-skeleton" aria-hidden="true" />
          )}
        </section>
      </div>

      {/* ---------------- database ---------------- */}
      <section className="content-panel" aria-labelledby="dash-db-heading">
        <div className="panel-heading">
          <div>
            <h2 id="dash-db-heading">Database</h2>
            <p>
              MongoDB collections, their fields and how they link. Hover a collection to trace it.
            </p>
          </div>
          {database && (
            <ul className="dash-chips">
              <li>
                <span>Database</span> {database.name}
              </li>
              <li>
                <span>Collections</span> {database.collections.length}
              </li>
              <li>
                <span>Documents</span>{' '}
                {formatNum(database.collections.reduce((t, c) => t + c.count, 0))}
              </li>
              {formatBytes(database.dataSize) && (
                <li>
                  <span>Data</span> {formatBytes(database.dataSize)}
                </li>
              )}
              {formatBytes(database.indexSize) && (
                <li>
                  <span>Indexes</span> {formatBytes(database.indexSize)}
                </li>
              )}
            </ul>
          )}
        </div>

        {database ? (
          <>
            <DatabaseDiagram collections={database.collections} />

            <div className="dash-row dash-row-3">
              <div>
                <h3 className="dash-subhead">Users by role</h3>
                <SegmentBar
                  label="Users by role"
                  parts={[
                    { label: 'Users', value: breakdowns.usersByRole.user, color: C2 },
                    { label: 'Admins', value: breakdowns.usersByRole.admin, color: C3 },
                  ]}
                />
              </div>
              <div>
                <h3 className="dash-subhead">Matches by status</h3>
                <SegmentBar
                  label="Matches by status"
                  parts={[
                    { label: 'Waiting', value: breakdowns.matchesByStatus.waiting, color: C1 },
                    { label: 'Active', value: breakdowns.matchesByStatus.active, color: C2 },
                    { label: 'Done', value: breakdowns.matchesByStatus.done, color: C3 },
                  ]}
                />
              </div>
              <div>
                <h3 className="dash-subhead">Plays by game (all time)</h3>
                <BarList
                  color={C1}
                  rows={breakdowns.playsByGame
                    .slice(0, 6)
                    .map((g) => ({ label: g.title, value: g.plays }))}
                  empty="No plays yet"
                />
              </div>
            </div>
          </>
        ) : (
          <div className="admin-skeleton dash-diagram-skeleton" aria-hidden="true" />
        )}
      </section>

      {/* ---------------- messages ---------------- */}
      <section className="content-panel" aria-labelledby="dash-messages-heading">
        <div className="panel-heading">
          <div>
            <h2 id="dash-messages-heading">Messages</h2>
            <p>Sent from the Contact page, newest first</p>
          </div>
          {messages && (
            <div className="dash-message-tools">
              <span className="panel-tag">
                {unreadCount ? `${formatNum(unreadCount)} unread` : 'All read'}
              </span>
              <label className="dash-message-filter">
                <input
                  type="checkbox"
                  checked={unreadOnly}
                  onChange={(e) => setUnreadOnly(e.target.checked)}
                />
                Unread only
              </label>
            </div>
          )}
        </div>

        {messageNotice && (
          <p className="admin-notice" role="status">
            {messageNotice}
          </p>
        )}

        {shownMessages === null ? (
          <div className="admin-skeleton dash-chart-skeleton" aria-hidden="true" />
        ) : shownMessages.length === 0 ? (
          <p className="chart-empty">
            {unreadOnly && messages.length ? 'No unread messages.' : 'No messages yet.'}
          </p>
        ) : (
          <ul className="dash-messages">
            {shownMessages.map((m) => (
              <li key={m.id} className={m.read ? '' : 'is-unread'}>
                <div className="dash-message-head">
                  <div className="dash-message-from">
                    {!m.read && <span className="dash-unread-dot" role="img" aria-label="Unread" />}
                    <strong>{m.name}</strong>
                    <a href={`mailto:${m.email}`}>{m.email}</a>
                  </div>
                  <time dateTime={m.createdAt}>
                    {formatDate(m.createdAt)}, {formatTime(m.createdAt)}
                  </time>
                </div>
                <p className="dash-message-text">{m.message}</p>
                <span className="admin-actions">
                  <button type="button" className="admin-btn" onClick={() => toggleRead(m)}>
                    {m.read ? 'Mark unread' : 'Mark read'}
                  </button>
                  <button
                    type="button"
                    className="admin-btn admin-btn-danger"
                    onClick={() => removeMessage(m)}
                  >
                    Delete
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* ---------------- users + games ---------------- */}
      <div className="admin-grid">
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
                          <Avatar name={u.name} avatar={u.avatar} className="player-avatar" />
                          <strong>{u.name}</strong>
                        </span>
                      </td>
                      <td>
                        <span className={`role-badge ${u.role === 'admin' ? 'is-admin' : ''}`}>
                          {u.role === 'admin' ? 'Admin' : 'User'}
                        </span>
                      </td>
                      <td>{formatDate(u.createdAt)}</td>
                      <td className="numeric">{formatNum(u.scores)}</td>
                      <td className="numeric">
                        <span className="admin-actions">
                          <button
                            type="button"
                            className="admin-btn"
                            onClick={() => toggleRole(u)}
                            disabled={u.id === user?.id}
                            title={u.id === user?.id ? 'You can’t change your own role' : undefined}
                          >
                            {u.role === 'admin' ? 'Make user' : 'Make admin'}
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

export default Dashboard;
