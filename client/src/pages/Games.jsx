
 // Games.jsx - games page that shows every game as a card
// Author: Reachnid Group
// Centennial College - Fall 2026

// URL: /play (each card links to /play/<slug>). The list comes from GET /api/games, so a new
// game folder shows up here without any client changes.

//=============================================================
//                          IMPORTS
//=============================================================

// import react hooks & the router
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';

// import the API helper
import { api } from '../utils/api.js';

// import the "make an account?" pop-up for visitors
import { useSignUpPrompt } from '../components/SignUpPrompt.jsx';

//=============================================================
//                          HELPERS
//=============================================================

// short label for the card - online match games vs score games
const gameType = (g) =>
  g.mode === 'match' ? `Online · ${g.maxPlayers === 4 ? '4' : '2'} players` : 'Single player';

// available genre categories
const genreCategories = [
  'All Games',
  'Tactical',
  'Strategy',
  'Retro',
  'Arcade',
  'Puzzle',
  'FPS',
  'Action',
  'Survival'
];

// game categories based on each game's folder name
const gameGenres = {
  automate: ['Tactical', 'Strategy'],
  'crowns-and-bones': ['Tactical', 'Strategy'],
  doors: ['Puzzle'],
  'mern-stacker': ['Retro', 'Arcade'],
  'scarab-21': ['Puzzle', 'Strategy'],
  snake: ['Retro', 'Arcade'],
  'retro-paddle': ['Retro', 'Arcade'],
  'boarded-up': ['FPS', 'Action', 'Survival'],
  '2048': ['Puzzle']
};

// saved game information
const FAVORITES_KEY = 'reachnid_favorite_games';
const RECENT_KEY = 'reachnid_recent_games';

// read saved information from the browser
const loadSavedGames = (key) => {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(saved) ? saved : [];
  } catch {
    return [];
  }
};

// sort games based on the selected option
const sortGames = (games, sortBy) => {
  const sorted = [...games];

  if (sortBy === 'az') {
    return sorted.sort((a, b) =>
      (a.title || '').localeCompare(b.title || '')
    );
  }

  if (sortBy === 'za') {
    return sorted.sort((a, b) =>
      (b.title || '').localeCompare(a.title || '')
    );
  }

  if (sortBy === 'newest') {
    return sorted.sort((a, b) => {
      const aDate = Date.parse(a.createdAt || a.addedAt || '');
      const bDate = Date.parse(b.createdAt || b.addedAt || '');

      const firstDate = Number.isNaN(aDate) ? 0 : aDate;
      const secondDate = Number.isNaN(bDate) ? 0 : bDate;

      return secondDate - firstDate;
    });
  }

  return sorted;
};

//=============================================================
//                         COMPONENT
//=============================================================

// games page - with ?dev=1 in a dev build, links keep the flag so dev helpers stay on
// `user` is null for visitors, who are asked to make an account before playing
const Games = ({ user }) => {
  const [params] = useSearchParams();
  const showDev = import.meta.env.DEV && params.get('dev') === '1';
  const { guard, prompt } = useSignUpPrompt(user);

  const [games, setGames] = useState(null); // null = still loading
  const [selectedGenre, setSelectedGenre] = useState('All Games');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('default');
  const [playerMode, setPlayerMode] = useState('all');
  const [showFavorites, setShowFavorites] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const [favorites, setFavorites] = useState(() =>
    loadSavedGames(FAVORITES_KEY)
  );

  const [recentGames, setRecentGames] = useState(() =>
    loadSavedGames(RECENT_KEY)
  );

  // load the game list once
  useEffect(() => {
    let active = true;

    api('GET', '/games')
      .then((r) => {
        if (!active) return;

        if (r.status === 200 && Array.isArray(r.data)) {
          setGames(r.data);
          setLoadError(false);
        } else {
          setGames([]);
          setLoadError(true);
        }
      })
      .catch(() => {
        if (!active) return;

        setGames([]);
        setLoadError(true);
      });

    return () => {
      active = false;
    };
  }, []);

  // save favorite games
  useEffect(() => {
    try {
      localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
    } catch {
      // browser storage may be unavailable
    }
  }, [favorites]);

  // save recently played games
  useEffect(() => {
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(recentGames));
    } catch {
      // browser storage may be unavailable
    }
  }, [recentGames]);

  // add or remove a favorite game
  const toggleFavorite = (slug) => {
    setFavorites((current) => {
      if (current.includes(slug)) {
        return current.filter((item) => item !== slug);
      }

      return [...current, slug];
    });
  };

  // track games when players open them
  const recordRecentlyPlayed = (slug) => {
    setRecentGames((current) => [
      slug,
      ...current.filter((item) => item !== slug)
    ].slice(0, 5));

    try {
      const updated = [
        slug,
        ...loadSavedGames(RECENT_KEY).filter((item) => item !== slug)
      ].slice(0, 5);

      localStorage.setItem(RECENT_KEY, JSON.stringify(updated));
    } catch {
      // browser storage may be unavailable
    }
  };

  // filter games by genre, search, player mode and favorites
  const filteredGames = games === null
    ? []
    : games.filter((g) => {
        const genres = gameGenres[g.slug] || [];

        const matchesGenre =
          selectedGenre === 'All Games' ||
          genres.includes(selectedGenre);

        const searchText = searchQuery.trim().toLowerCase();

        const matchesSearch =
          (g.title || '').toLowerCase().includes(searchText) ||
          (g.description || '').toLowerCase().includes(searchText) ||
          genres.some((genre) =>
            genre.toLowerCase().includes(searchText)
          );

        const matchesMode =
          playerMode === 'all' ||
          (playerMode === 'single' && g.mode !== 'match') ||
          (playerMode === 'multi' && g.mode === 'match');

        const matchesFavorites =
          !showFavorites || favorites.includes(g.slug);

        return (
          matchesGenre &&
          matchesSearch &&
          matchesMode &&
          matchesFavorites
        );
      });

  // sort the filtered game list
  const sortedGames = sortGames(filteredGames, sortBy);

  // get recently played games from the available games
  const recentGameList = recentGames
    .map((slug) => (games || []).find((g) => g.slug === slug))
    .filter(Boolean);

  // reset all game filters
  const clearFilters = () => {
    setSelectedGenre('All Games');
    setSearchQuery('');
    setSortBy('default');
    setPlayerMode('all');
    setShowFavorites(false);
  };

  // game launch link
  const gameLink = (slug) =>
    `/play/${slug}${showDev ? '?dev=1' : ''}`;

  //=============================================================
  //                         PAGE CONTENT
  //=============================================================

  return (
    <main className="page-main">
      {/* heading */}
      <section className="page-intro">
        <span className="eyebrow">REACHNID / COLLECTION</span>
        <h1>Games</h1>
        <p>Pick a classic, discover a favourite, and get ready to play.</p>
      </section>

      <section className="content-panel game-panel">
        <div className="panel-heading">
          <div>
            <h2>All Games</h2>
            <p>Made by the REACHNID team</p>
          </div>

          {games !== null && !loadError && (
            <span className="panel-tag">
              {sortedGames.length} {sortedGames.length === 1 ? 'game' : 'games'}
            </span>
          )}
        </div>

        {/* search games */}
        <div className="game-search">
          <input
            type="search"
            placeholder="Search games..."
            aria-label="Search games"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* filter games by genre */}
        <div
          className="genre-filters"
          role="group"
          aria-label="Filter games by genre"
        >
          {genreCategories.map((genre) => (
            <button
              key={genre}
              type="button"
              className={`genre-button ${
                selectedGenre === genre ? 'active' : ''
              }`}
              aria-pressed={selectedGenre === genre}
              onClick={() => setSelectedGenre(genre)}
            >
              {genre}
            </button>
          ))}
        </div>

        {/* player mode and favorite filters */}
        <div className="game-extra-filters">
          <div className="game-mode-filter">
            <label htmlFor="playerMode">Game mode:</label>

            <select
              id="playerMode"
              value={playerMode}
              onChange={(e) => setPlayerMode(e.target.value)}
            >
              <option value="all">All Players</option>
              <option value="single">Single-player</option>
              <option value="multi">Multiplayer</option>
            </select>
          </div>

          <button
            type="button"
            className={`genre-button favorite-filter ${
              showFavorites ? 'active' : ''
            }`}
            aria-pressed={showFavorites}
            onClick={() => setShowFavorites(!showFavorites)}
          >
            ♥ Favorites ({favorites.length})
          </button>
        </div>

        {/* sort games */}
        <div className="game-sort">
          <label htmlFor="gameSort">Sort by:</label>

          <select
            id="gameSort"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
          >
            <option value="default">Default</option>
            <option value="az">Name: A–Z</option>
            <option value="za">Name: Z–A</option>
            <option value="newest">Recently Added</option>
          </select>
        </div>

        {/* one card per game */}
        {games === null ? (
          <p>Loading games...</p>
        ) : loadError ? (
          <div className="no-games">
            <p>Unable to load games. Please check your connection to the server.</p>
          </div>
        ) : (
          <>
            {sortedGames.length === 0 && (
              <div className="no-games">
                <p>No games found.</p>

                <button
                  type="button"
                  className="genre-button"
                  onClick={clearFilters}
                >
                  Clear Filters
                </button>
              </div>
            )}

            <div className="games-grid">
              {sortedGames.map((g) => (
                <article className="game-card" key={g.slug}>
                  {/* the picture is a play button too - left out of the tab order and screen
                      readers, since the Play button below does the same thing */}
                  <Link
                    className="game-art-link"
                    to={gameLink(g.slug)}
                    tabIndex={-1}
                    aria-hidden="true"
                    onClick={(e) =>
                      guard(e, gameLink(g.slug), () => recordRecentlyPlayed(g.slug))
                    }
                  >
                    {g.thumbnail ? (
                      <img className="game-art" src={g.thumbnail} alt="" />
                    ) : (
                      <div className="game-art game-art-blank">{(g.title || '?')[0]}</div>
                    )}
                    <span className="game-art-play">▶</span>
                  </Link>

                  <div className="game-details">
                    <div className="game-card-top">
                      <span className="game-type">
                        {gameType(g)}
                      </span>

                      <button
                        type="button"
                        className={`game-favorite ${
                          favorites.includes(g.slug) ? 'saved' : ''
                        }`}
                        aria-label={
                          favorites.includes(g.slug)
                            ? `Remove ${g.title} from favorites`
                            : `Add ${g.title} to favorites`
                        }
                        aria-pressed={favorites.includes(g.slug)}
                        onClick={() => toggleFavorite(g.slug)}
                      >
                        {favorites.includes(g.slug) ? '♥' : '♡'}
                      </button>
                    </div>

                    <h3>{g.title}</h3>

                    <p>{g.description}</p>

                    {gameGenres[g.slug]?.length > 0 && (
                      <span className="game-genre-label">
                        {gameGenres[g.slug].join(' · ')}
                      </span>
                    )}

                    <Link
                      className="game-button"
                      to={gameLink(g.slug)}
                      onClick={(e) =>
                        guard(e, gameLink(g.slug), () => recordRecentlyPlayed(g.slug))
                      }
                    >
                      Play
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </>
        )}
      </section>

      {/* recently played games */}
      {!loadError && recentGameList.length > 0 && (
        <section className="content-panel recently-played-panel">
          <div className="panel-heading">
            <div>
              <h2>Recently Played</h2>
              <p>Jump back into your recent games.</p>
            </div>
          </div>

          <div className="recent-games-list">
            {recentGameList.map((g) => (
              <div className="recent-game" key={g.slug}>
                <div className="recent-game-info">
                  <strong>{g.title}</strong>
                  <span>{gameType(g)}</span>
                </div>

                <Link
                  className="recent-play-button"
                  to={gameLink(g.slug)}
                  onClick={(e) =>
                    guard(e, gameLink(g.slug), () => recordRecentlyPlayed(g.slug))
                  }
                >
                  Play Again
                </Link>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* "want to make an account?" pop-up for visitors */}
      {prompt}
    </main>
  );
};

//=============================================================
//                          EXPORTS
//=============================================================

export default Games;
