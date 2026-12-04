// Profile.jsx - the signed-in player's profile: their details, stats and account settings
// Author: Reachnid Group
// Centennial College - Fall 2026

// URL: /profile (signed-in users and admins). Uses the account routes in user_routes.js:
//   GET /users/me, PUT /users/me (name or password), PUT /users/me/avatar, DELETE /users/me
// and GET /stats/me for the player's statistics.

//=============================================================
//                          IMPORTS
//=============================================================

// import react hooks & the router
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

// import the API helper & the display settings
import { api } from '../utils/api.js';
import { useSettings, ACCENTS, FONT_SIZES } from '../hooks/useSettings.js';

// import the avatar & its editor
import Avatar from '../components/Avatar.jsx';
import AvatarEditor from '../components/AvatarEditor.jsx';

//=============================================================
//                          SETTINGS
//=============================================================

// same rules as the server (user_service.js), so mistakes show before sending
const NAME_PATTERN = /^[A-Za-z0-9_]{3,20}$/;
const MIN_PASSWORD_LENGTH = 6;
const MAX_PASSWORD_BYTES = 72;

//=============================================================
//                          HELPERS
//=============================================================

// "March 2026"
const formatJoined = (date) =>
  date ? new Date(date).toLocaleDateString('en-CA', { month: 'long', year: 'numeric' }) : '';

// a password problem, or '' when it is fine
const passwordProblem = (password) => {
  if (password.length < MIN_PASSWORD_LENGTH)
    return 'Your new password must be at least 6 characters long';
  if (new TextEncoder().encode(password).length > MAX_PASSWORD_BYTES)
    return 'Your new password is too long';
  return '';
};

// a row of radio buttons drawn as one segmented control
const Segmented = ({ name, legend, options, value, onChange, renderLabel }) => (
  <fieldset className="settings-group">
    <legend>{legend}</legend>
    <div className="settings-segmented">
      {options.map((o) => (
        <label key={o.id} className={value === o.id ? 'selected' : ''}>
          <input
            type="radio"
            name={name}
            value={o.id}
            checked={value === o.id}
            onChange={() => onChange(o.id)}
          />
          {renderLabel ? renderLabel(o) : o.label}
        </label>
      ))}
    </div>
  </fieldset>
);

// a success or error line under a form
const FormMessage = ({ message }) =>
  message ? (
    <p
      role={message.ok ? 'status' : 'alert'}
      className={`profile-message ${message.ok ? 'ok' : 'error'}`}
    >
      {message.text}
    </p>
  ) : null;

//=============================================================
//                         COMPONENT
//=============================================================

// profile page - `user` is the signed-in user, `setUser` updates it (e.g. after a name change)
const Profile = ({ user, setUser }) => {
  const navigate = useNavigate();
  const [settings, changeSettings] = useSettings();

  const [account, setAccount] = useState(null); // { name, role, createdAt } - null while loading
  const [stats, setStats] = useState(null); // from GET /stats/me - null while loading or failed
  const [titles, setTitles] = useState({}); // game slug -> title
  const [loadError, setLoadError] = useState(false);

  const [nameMessage, setNameMessage] = useState(null); // { ok, text }
  const [passwordMessage, setPasswordMessage] = useState(null);
  const [deleteMessage, setDeleteMessage] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editingAvatar, setEditingAvatar] = useState(false);
  const [avatarMessage, setAvatarMessage] = useState(null);

  // load the account, the stats and the game titles together
  useEffect(() => {
    let active = true;
    Promise.all([api('GET', '/users/me'), api('GET', '/stats/me'), api('GET', '/games')]).then(
      ([me, myStats, games]) => {
        if (!active) return;
        if (me.status !== 200) return setLoadError(true);
        setAccount(me.data);
        if (myStats.status === 200) setStats(myStats.data);
        if (games.status === 200 && Array.isArray(games.data)) {
          setTitles(Object.fromEntries(games.data.map((g) => [g.slug, g.title])));
        }
      },
    );
    return () => {
      active = false;
    };
  }, []);

  // PUT /users/me with a new name
  async function changeName(e) {
    e.preventDefault();
    const name = new FormData(e.currentTarget).get('name').trim();
    if (name === account.name)
      return setNameMessage({ ok: false, text: 'That is already your username' });
    if (!NAME_PATTERN.test(name)) {
      return setNameMessage({
        ok: false,
        text: 'Username must be 3-20 letters, numbers or underscores',
      });
    }

    setBusy(true);
    const r = await api('PUT', '/users/me', { name });
    setBusy(false);
    if (r.status !== 200) {
      return setNameMessage({ ok: false, text: r.data?.error || 'Could not change your username' });
    }
    setAccount(r.data);
    setUser({ ...user, name: r.data.name, avatar: r.data.avatar }); // the nav bar updates straight away
    setNameMessage({ ok: true, text: 'Username updated' });
  }

  // PUT /users/me with the current and new passwords
  async function changePassword(e) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const currentPassword = form.get('currentPassword');
    const newPassword = form.get('newPassword');

    const problem = passwordProblem(newPassword);
    if (problem) return setPasswordMessage({ ok: false, text: problem });
    if (newPassword !== form.get('confirmPassword')) {
      return setPasswordMessage({ ok: false, text: 'Your new passwords do not match' });
    }

    setBusy(true);
    const r = await api('PUT', '/users/me', { currentPassword, newPassword });
    setBusy(false);
    if (r.status !== 200) {
      return setPasswordMessage({
        ok: false,
        text: r.data?.error || 'Could not change your password',
      });
    }
    formEl.reset();
    setPasswordMessage({ ok: true, text: 'Password updated' });
  }

  // DELETE /users/me - this also signs the user out
  async function deleteAccount() {
    setBusy(true);
    const r = await api('DELETE', '/users/me');
    setBusy(false);
    if (r.status !== 204) {
      setConfirmDelete(false);
      return setDeleteMessage({
        ok: false,
        text: r.data?.error || 'Could not delete your account',
      });
    }
    setUser(null);
    navigate('/');
  }

  //=============================================================
  //                         PAGE CONTENT
  //=============================================================

  if (loadError) {
    return (
      <main className="page-main">
        <section className="content-panel">
          <p role="alert">Unable to load your profile. Please refresh the page or sign in again.</p>
        </section>
      </main>
    );
  }

  if (!account) {
    return (
      <main className="page-main">
        <p>Loading…</p>
      </main>
    );
  }

  const matchesPlayed = stats ? stats.matchWins + stats.matchLosses + stats.matchDraws : 0;

  return (
    <main className="page-main profile-page">
      {/* heading */}
      <section className="page-intro">
        <span className="eyebrow">REACHNID / ACCOUNT</span>
        <h1>Your Profile</h1>
        <p>See how you&apos;re doing and manage your account.</p>
      </section>

      {/* who you are */}
      <section className="content-panel">
        <div className="profile-summary">
          <Avatar name={account.name} avatar={account.avatar} className="profile-avatar" />
          <div className="profile-summary-text">
            <h2>
              {account.name}
              <span className="panel-tag profile-role">
                {account.role === 'admin' ? 'Admin' : 'Player'}
              </span>
            </h2>
            <p>Member since {formatJoined(account.createdAt)}</p>
            <FormMessage message={avatarMessage} />
          </div>
          {!editingAvatar && (
            <button
              type="button"
              className="profile-cancel profile-edit-avatar"
              onClick={() => {
                setAvatarMessage(null);
                setEditingAvatar(true);
              }}
            >
              Change avatar
            </button>
          )}
        </div>

        {/* avatar editor - opens under the summary */}
        {editingAvatar && (
          <AvatarEditor
            account={account}
            onClose={() => setEditingAvatar(false)}
            onSaved={(updated) => {
              setAccount(updated);
              setUser({ ...user, avatar: updated.avatar }); // the nav bar updates straight away
              setEditingAvatar(false);
              setAvatarMessage({ ok: true, text: 'Avatar updated' });
            }}
          />
        )}
      </section>

      {/* display settings - saved in this browser */}
      <section className="content-panel" aria-labelledby="profileSettingsTitle">
        <div className="panel-heading">
          <div>
            <h2 id="profileSettingsTitle">Settings</h2>
            <p>Change how REACHNID looks on this device</p>
          </div>
        </div>

        <div className="settings-grid">
          <Segmented
            name="theme"
            legend="Appearance"
            options={[
              { id: 'light', label: '☀ Light' },
              { id: 'dark', label: '☾ Dark' },
            ]}
            value={settings.theme}
            onChange={(theme) => changeSettings({ theme })}
          />

          <Segmented
            name="fontSize"
            legend="Font size"
            options={FONT_SIZES}
            value={settings.fontSize}
            onChange={(fontSize) => changeSettings({ fontSize })}
          />

          <fieldset className="settings-group settings-accent">
            <legend>Theme colour</legend>
            <div className="settings-swatches">
              {ACCENTS.map((a) => (
                <label key={a.id} className={settings.accent === a.id ? 'selected' : ''}>
                  <input
                    type="radio"
                    name="accent"
                    value={a.id}
                    checked={settings.accent === a.id}
                    onChange={() => changeSettings({ accent: a.id })}
                  />
                  {/* fixed colours (inline styles aren't recoloured), so each swatch shows its own */}
                  <span
                    className="settings-swatch"
                    style={{ background: a.swatch }}
                    aria-hidden="true"
                  />
                  {a.label}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </section>

      {/* stats */}
      <section className="content-panel" aria-labelledby="profileStatsTitle">
        <div className="panel-heading">
          <div>
            <h2 id="profileStatsTitle">Your Stats</h2>
            <p>Scores you submitted and online matches you finished</p>
          </div>
        </div>

        {!stats ? (
          <p>Stats are unavailable right now.</p>
        ) : (
          <>
            <dl className="profile-stats">
              <div>
                <dt>Games played</dt>
                <dd>{stats.gamesPlayed.toLocaleString('en-CA')}</dd>
              </div>
              <div>
                <dt>Different games</dt>
                <dd>{stats.uniqueGamesPlayed}</dd>
              </div>
              <div>
                <dt>Match wins</dt>
                <dd>{stats.matchWins}</dd>
              </div>
              <div>
                <dt>Match record</dt>
                <dd className="profile-record">
                  {matchesPlayed === 0
                    ? '—'
                    : `${stats.matchWins}W · ${stats.matchLosses}L · ${stats.matchDraws}D`}
                </dd>
              </div>
            </dl>

            <h3 className="profile-subheading">Best scores</h3>
            {stats.bestScores.length === 0 ? (
              <p className="profile-empty">
                No scores yet - play a game to get on the leaderboard!
              </p>
            ) : (
              <div className="table-scroll">
                <table className="score-table">
                  <thead>
                    <tr>
                      <th scope="col">Game</th>
                      <th scope="col" className="numeric">
                        Best Score
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {stats.bestScores.map((row) => (
                      <tr key={row.game}>
                        <td>{titles[row.game] || row.game}</td>
                        <td className="numeric score-value">
                          {row.score === null ? '—' : row.score.toLocaleString('en-CA')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
      </section>

      {/* edit details */}
      <section className="content-panel" aria-labelledby="profileEditTitle">
        <div className="panel-heading">
          <div>
            <h2 id="profileEditTitle">Account</h2>
            <p>Change your username or password</p>
          </div>
        </div>

        <div className="profile-forms">
          <form className="profile-form" onSubmit={changeName}>
            <h3>Username</h3>
            <label htmlFor="profileName">New username</label>
            <input
              id="profileName"
              name="name"
              defaultValue={account.name}
              autoComplete="username"
              required
            />
            <p className="profile-hint">3-20 letters, numbers or underscores.</p>
            <FormMessage message={nameMessage} />
            <button type="submit" className="game-button" disabled={busy}>
              Save username
            </button>
          </form>

          <form className="profile-form" onSubmit={changePassword}>
            <h3>Password</h3>
            <label htmlFor="profileCurrentPassword">Current password</label>
            <input
              id="profileCurrentPassword"
              name="currentPassword"
              type="password"
              autoComplete="current-password"
              required
            />
            <label htmlFor="profileNewPassword">New password</label>
            <input
              id="profileNewPassword"
              name="newPassword"
              type="password"
              minLength={MIN_PASSWORD_LENGTH}
              autoComplete="new-password"
              required
            />
            <label htmlFor="profileConfirmPassword">Confirm new password</label>
            <input
              id="profileConfirmPassword"
              name="confirmPassword"
              type="password"
              minLength={MIN_PASSWORD_LENGTH}
              autoComplete="new-password"
              required
            />
            <FormMessage message={passwordMessage} />
            <button type="submit" className="game-button" disabled={busy}>
              Save password
            </button>
          </form>
        </div>
      </section>

      {/* delete account */}
      <section className="content-panel profile-danger" aria-labelledby="profileDeleteTitle">
        <h2 id="profileDeleteTitle">Delete Account</h2>
        <p>
          This permanently removes your account, your scores and every online match you took part
          in. It can&apos;t be undone.
        </p>
        <FormMessage message={deleteMessage} />
        {confirmDelete ? (
          <div className="profile-danger-actions">
            <button
              type="button"
              className="profile-delete"
              onClick={deleteAccount}
              disabled={busy}
            >
              Yes, delete my account
            </button>
            <button
              type="button"
              className="profile-cancel"
              onClick={() => setConfirmDelete(false)}
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="profile-delete"
            onClick={() => {
              setDeleteMessage(null);
              setConfirmDelete(true);
            }}
          >
            Delete account
          </button>
        )}
      </section>
    </main>
  );
};

//=============================================================
//                          EXPORTS
//=============================================================

export default Profile;
