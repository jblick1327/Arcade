// About.jsx - about us page: who we are, what we built and the team
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

// import react hooks & the router
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

// import the API helper
import { api } from '../utils/api.js';

//=============================================================
//                          SETTINGS
//=============================================================

// team members shown as cards - edit a role or blurb here and the page updates
const TEAM = [
  {
    name: 'Darryn',
    role: 'Server & integration',
    blurb: 'Brought the MVC server and everyone’s work together.',
  },
  {
    name: 'Adrian',
    role: 'Dashboards & UI',
    blurb: 'Designs the player and admin dashboard screens.',
  },
  {
    name: 'Ahmed',
    role: 'Front-end pages',
    blurb: 'Built the About, Contact and Admin pages and Retro Paddle.',
  },
  {
    name: 'Lex',
    role: 'UI/UX design',
    blurb: 'Drew the concepts for the home, game and sign-in pages.',
  },
  {
    name: 'James',
    role: 'Platform & backend',
    blurb: 'Runs the repo, the game SDK, matches and hosting.',
  },
];

// what the site is built with
const STACK = ['React', 'Vite', 'Node.js', 'Express', 'MongoDB', 'HTML5 Canvas'];

// what we care about when making the site
const VALUES = [
  {
    title: 'Play in one click',
    text: 'Every game runs in the browser. No downloads, no installs.',
  },
  {
    title: 'Fair leaderboards',
    text: 'Scores are saved by the server, so the rankings stay honest.',
  },
  {
    title: 'Open to classmates',
    text: 'Any student can add a game by dropping a folder into the repo.',
  },
];

//=============================================================
//                         COMPONENT
//=============================================================

// about page - mission, quick facts, values, team and tech stack
const About = () => {
  const [games, setGames] = useState(null); // null = still loading

  // load the game list so the "games" count is always current
  useEffect(() => {
    api('GET', '/games').then((r) => setGames(r.status === 200 ? r.data : []));
  }, []);

  const online = games ? games.filter((g) => g.mode === 'match').length : null;

  // quick facts shown under the intro
  const facts = [
    { value: games ? games.length : '…', label: 'Games to play' },
    { value: online ?? '…', label: 'Online multiplayer' },
    { value: TEAM.length, label: 'Team members' },
    { value: '2026', label: 'Centennial College, Fall term' },
  ];

  return (
    <main className="page-main about-page">
      {/* heading */}
      <section className="page-intro">
        <span className="eyebrow">REACHNID / ABOUT US</span>
        <h1>About Us</h1>
        <p>
          We are REACHNID, a team of game development students who built an arcade-style website
          featuring a collection of classic and modern browser games.
        </p>
      </section>

      {/* quick facts */}
      <ul className="about-facts" aria-label="Quick facts">
        {facts.map((f) => (
          <li key={f.label}>
            <strong>{f.value}</strong>
            <span>{f.label}</span>
          </li>
        ))}
      </ul>

      {/* mission + values */}
      <section className="content-panel about-mission">
        <div className="panel-heading">
          <div>
            <h2>Our Mission</h2>
            <p>Why we made REACHNID</p>
          </div>
        </div>
        <p className="about-lead">
          We wanted one place where classmates could play each other’s games, chase high scores and
          challenge friends online, all from a browser tab.
        </p>
        <div className="about-values">
          {VALUES.map((v) => (
            <article key={v.title}>
              <h3>{v.title}</h3>
              <p>{v.text}</p>
            </article>
          ))}
        </div>
      </section>

      {/* team */}
      <section className="content-panel about-team-panel" aria-labelledby="about-team-heading">
        <div className="panel-heading">
          <div>
            <h2 id="about-team-heading">Meet the Team</h2>
            <p>The people behind the arcade</p>
          </div>
          <span className="panel-tag">{TEAM.length} members</span>
        </div>
        <ul className="about-team">
          {TEAM.map((m) => (
            <li className="about-member" key={m.name}>
              <div className="about-avatar" aria-hidden="true">
                {m.name[0]}
              </div>
              <h3>{m.name}</h3>
              <span className="about-role">{m.role}</span>
              <p>{m.blurb}</p>
            </li>
          ))}
        </ul>
      </section>

      {/* tech stack + call to action */}
      <section className="content-panel about-stack">
        <div>
          <h2>Built With</h2>
          <ul className="about-chips" aria-label="Technologies">
            {STACK.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
        <div className="about-cta">
          <Link className="game-button" to="/play">
            Browse the games
          </Link>
          <Link className="about-link" to="/contact">
            Get in touch
          </Link>
        </div>
      </section>
    </main>
  );
};

//=============================================================
//                          EXPORTS
//=============================================================

export default About;
