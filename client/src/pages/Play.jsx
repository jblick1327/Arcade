// Play.jsx - play page with the game iframe, leaderboard and match lobby
// Author: Reachnid Group
// Centennial College - Fall 2026

// URL: /play/:slug[?match=<id>][&dev=1]
//   match  open that online match instead of the lobby / local play
//   dev    (dev builds only) show developer helpers such as "Reload game iframe"

//=============================================================
//                          IMPORTS
//=============================================================

// import react hooks & the router
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';

// import the API helper & the SDK bridge
import { api } from '../utils/api.js';
import { attachBridge } from '../utils/bridge.js';
import { latestRequest, startPolling } from '../utils/requests.js';

//=============================================================
//                          SETTINGS
//=============================================================

const LEADERBOARD_SIZE = 10;
const LOBBY_POLL_MS = 5000;

//=============================================================
//                          HELPERS
//=============================================================

// the current page URL without the dev flag, safe to send to another player
function inviteUrl() {
  const url = new URL(window.location.href);
  if (url.searchParams.has('dev')) url.searchParams.delete('dev');
  return url.href;
}

// one-line description of a match: who is playing and how it stands
function statusLine(m, showDev, maxPlayers) {
  const link = showDev ? inviteUrl() : window.location.href;
  if (m.status === 'waiting')
    return maxPlayers === 4
      ? `Waiting for players (${m.players.length}/4). Send them this link: ${link}`
      : `Waiting for an opponent. Send them this link: ${link}`;
  const players = m.players.map((p) => p.name).join(' vs ');
  if (m.status === 'done')
    return `${players} — ${m.winner === null ? 'draw' : m.players[m.winner].name + ' won'}`;
  return `${players} — in progress`;
}

// one button per named action the game's server hook offers on this match
// (for example Automate's "Restart draft")
function ActionButtons({ m, busy, onRun }) {
  return (m?.actions || []).map((a) => (
    <button key={a.name} type="button" disabled={busy} onClick={() => onRun(m, a)}>
      {a.label}
    </button>
  ));
}

// button that copies the invite link to the clipboard
function CopyInvite() {
  const [status, setStatus] = useState('');

  async function copy() {
    try {
      await navigator.clipboard.writeText(inviteUrl());
      setStatus('Invite copied.');
    } catch {
      setStatus('Copy the link shown above.');
    }
  }

  return (
    <p>
      <button type="button" onClick={copy}>
        Copy invite link
      </button>{' '}
      <span role="status">{status}</span>
    </p>
  );
}

//=============================================================
//                         COMPONENT
//=============================================================

// the game page - `user` is the signed-in user, or null for guests
// A new route or identity owns a new set of requests. Old async handlers
// must not update the new page or navigate it after a response arrives.
const Play = ({ user }) => {
  const { slug } = useParams();
  const [params] = useSearchParams();
  return <PlaySession key={JSON.stringify([slug, params.get('match'), user?.id, params.get('dev')])} user={user} />;
};

const PlaySession = ({ user }) => {
  const { slug } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const matchId = params.get('match');
  const showDev = import.meta.env.DEV && params.get('dev') === '1';
  const lobbyPath = `/play/${slug}${showDev ? '?dev=1' : ''}`;

  const [game, setGame] = useState(null); // null = loading, false = not found
  const [board, setBoard] = useState([]);
  const [match, setMatch] = useState(null);
  const [lobby, setLobby] = useState([]);
  const [lobbyStopped, setLobbyStopped] = useState(false);
  const [reloadCount, setReloadCount] = useState(0);
  const [acting, setActing] = useState(false);
  const [actionError, setActionError] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const iframeRef = useRef(null);
  const active = useRef(false);
  const boardRequests = useRef(null);
  if (!boardRequests.current) boardRequests.current = latestRequest();
  const lobbyPoll = useRef(null);
  useLayoutEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
      boardRequests.current.invalidate();
    };
  }, []);

  const acceptMatch = useCallback((next) => {
    if (!active.current || next?.id !== matchId) return;
    setMatch((current) => !current || next.version >= current.version ? next : current);
  }, [matchId]);

  //=============================================================
  //                        DATA LOADING
  //=============================================================

  useEffect(() => {
    let current = true;
    api('GET', `/games/${slug}`).then((r) => {
      if (current && active.current) setGame(r.status === 200 ? r.data : false);
    });
    return () => { current = false; };
  }, [slug]);

  const loadBoard = useCallback(async () => {
    if (!active.current) return;
    const current = boardRequests.current.begin();
    const r = await api('GET', `/games/${slug}/leaderboard?limit=${LEADERBOARD_SIZE}`);
    if (active.current && current() && r.status === 200) setBoard(r.data);
  }, [slug]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  // clear old errors when moving to a different game or match
  useEffect(() => {
    setActionError('');
    setCancelError('');
  }, [slug, matchId]);

  // connect the game iframe to the site. Re-attaches when the game, user or match changes,
  // or when the dev "Reload game iframe" button remounts the iframe.
  useEffect(() => {
    setMatch(null);
    if (!game || !iframeRef.current) return undefined;
    return attachBridge(iframeRef.current, {
      slug,
      user,
      matchId,
      onScore: loadBoard,
      onMatch: acceptMatch,
    });
  }, [game, slug, user?.id, matchId, loadBoard, reloadCount, acceptMatch]);

  const isMatchGame = game && game.mode === 'match';

  const loadLobby = useCallback(() => lobbyPoll.current?.refresh(), []);

  // Keep the lobby fresh without overlapping requests or polling hidden tabs.
  useEffect(() => {
    if (!isMatchGame || matchId) return undefined;
    const poll = startPolling({
      request: () => api('GET', `/games/${slug}/matches`),
      onResult: (data) => { if (active.current) setLobby(data); },
      // a 401/403/404 will not fix itself, so say so instead of silently freezing the lobby
      onStop: () => { if (active.current) setLobbyStopped(true); },
      interval: LOBBY_POLL_MS,
    });
    lobbyPoll.current = poll;
    return () => {
      poll.stop();
      lobbyPoll.current = null;
    };
  }, [isMatchGame, matchId, slug, user?.id]);

  //=============================================================
  //                       MATCH ACTIONS
  //=============================================================

  function openMatch(id) {
    const search = new URLSearchParams({ match: id });
    if (showDev) search.set('dev', '1');
    navigate(`?${search}`);
  }

  async function newMatch() {
    const r = await api('POST', `/games/${slug}/matches`);
    if (active.current && r.status === 201) openMatch(r.data.id);
  }

  async function join(id) {
    const r = await api('POST', `/matches/${id}/join`);
    if (!active.current) return;
    if (r.status === 200) {
      if (id === matchId) acceptMatch(r.data);
      else openMatch(id);
    } else {
      loadLobby();
    }
  }

  // run a named action from the game's server hook (asks first when the action has a confirm message)
  async function runAction(m, action) {
    if (action.confirm && !window.confirm(action.confirm)) return;
    setActionError('');
    setActing(true);
    const r = await api('POST', `/matches/${m.id}/actions/${action.name}`, { version: m.version });
    if (!active.current) return;
    setActing(false);
    if (r.status === 200) {
      if (matchId === m.id) acceptMatch(r.data);
      else loadLobby();
    } else {
      if (r.data?.match && matchId === m.id) acceptMatch(r.data.match);
      if (!matchId) loadLobby();
      // if the other player already ran it, the refreshed match no longer offers it - that is success
      if (!(r.data?.match && !r.data.match.actions?.some((a) => a.name === action.name))) {
        setActionError(r.data?.error || 'Could not complete that action. Please try again.');
      }
    }
  }

  // delete a waiting match nobody has joined yet, then return to the lobby
  async function cancelMatch(m) {
    if (!window.confirm('Cancel this waiting match?')) return;
    setCancelError('');
    setCancelling(true);
    const r = await api('DELETE', `/matches/${m.id}`);
    if (!active.current) return;
    setCancelling(false);
    if (r.status === 204) {
      navigate(lobbyPath);
    } else {
      setCancelError(r.data?.error || 'Could not cancel match. Please try again.');
    }
  }

  // the button for one lobby row: Join someone else's match, Resume your own,
  // or the game's actions when your match is blocked
  function lobbyAction(m) {
    if (!user) return null;
    if (m.you === null) {
      return (
        <button type="button" onClick={() => join(m.id)}>
          Join
        </button>
      );
    }
    if (m.blocked) return <ActionButtons m={m} busy={acting} onRun={runAction} />;
    return (
      <button type="button" onClick={() => openMatch(m.id)}>
        Resume
      </button>
    );
  }

  //=============================================================
  //                           RENDER
  //=============================================================

  if (game === null) return <p>Loading…</p>;
  if (game === false) return <p>Game not found</p>;

  const inMatch = match && match.you !== null;
  const canCancel =
    user &&
    match?.status === 'waiting' &&
    match.players.length === 1 &&
    match.players[0].id === user.id;

  return (
    <main>
      <h1>{game.title}</h1>
      {actionError && <p role="alert">{actionError}</p>}
      {cancelError && <p role="alert">{cancelError}</p>}

      {/* lobby - list of open matches */}
      {isMatchGame && !matchId && (
        <section>
          {lobbyStopped && (
            <p role="alert" className="form-error">
              The match list stopped updating. Reload the page to try again.
            </p>
          )}
          {user ? (
            <p>
              <button type="button" onClick={newMatch}>
                New online match
              </button>
            </p>
          ) : (
            <p>Log in to play online</p>
          )}
          <ul>
            {lobby.map((m) => (
              <li key={m.id}>
                {m.players[0].name}
                {game.maxPlayers === 4 ? ` (${m.players.length}/4 players)` : ''}{' '}
                {m.blocked && <span>{m.blocked} </span>}
                {lobbyAction(m)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* inside one match */}
      {isMatchGame && matchId && (
        <section>
          <p>{match ? statusLine(match, showDev, game.maxPlayers) : 'Loading match…'}</p>
          {match?.blocked && <p>{match.blocked}</p>}
          {match?.actions?.length > 0 && (
            <p>
              <ActionButtons m={match} busy={acting} onRun={runAction} />
            </p>
          )}
          {showDev && inMatch && match.status === 'waiting' && <CopyInvite key={matchId} />}
          {user && match && !inMatch && match.status === 'waiting' && (
            <p>
              <button type="button" onClick={() => join(matchId)}>
                Join this match
              </button>
            </p>
          )}
          {canCancel && (
            <p>
              <button type="button" disabled={cancelling} onClick={() => cancelMatch(match)}>
                Cancel match
              </button>
            </p>
          )}
          <p>
            <Link to={lobbyPath}>Leave</Link>
          </p>
        </section>
      )}

      {showDev && (
        <p>
          <button type="button" onClick={() => setReloadCount((n) => n + 1)}>
            Reload game iframe
          </button>
        </p>
      )}

      {/* the iframe is keyed so switching game/match (or a dev reload) mounts a fresh one */}
      <iframe
        ref={iframeRef}
        key={slug + ':' + (matchId || 'local') + ':' + reloadCount}
        src={`/games/${slug}/`}
        width={game.width}
        height={game.height}
        title={game.title}
        className="game-frame"
        style={{ aspectRatio: `${game.width} / ${game.height}` }}
      />

      {!user && <p>Log in to save your score.</p>}

      <h2>Leaderboard</h2>
      <table>
        <thead>
          <tr>
            <th>Rank</th>
            <th>Name</th>
            <th>Score</th>
          </tr>
        </thead>
        <tbody>
          {board.map((row, i) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td>{row.name}</td>
              <td>{row.score}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </main>
  );
};

//=============================================================
//                          EXPORTS
//=============================================================

export default Play;
