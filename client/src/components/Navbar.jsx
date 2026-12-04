// Navbar.jsx - REACHNID nav bar with page links and login status (the light/dark switch and
// other display settings are on the Profile page)
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

// import the router links
import { Link, NavLink } from 'react-router-dom';

// import the role check & the player's avatar
import { canSee } from '../utils/roles.js';
import Avatar from './Avatar.jsx';

//=============================================================
//                          SETTINGS
//=============================================================

// pages shown in the nav bar - `role` is the lowest role that sees the link
const LINKS = [
  { to: '/', label: 'Home', role: 'visitor' },
  { to: '/play', label: 'Games', role: 'visitor' },
  { to: '/leaderboard', label: 'Leaderboard', role: 'user' },
  { to: '/about', label: 'About Us', role: 'user' },
  { to: '/contact', label: 'Contact', role: 'user' },
  { to: '/dashboard', label: 'Dashboard', role: 'admin' },
];

//=============================================================
//                         COMPONENT
//=============================================================

// site nav bar - `user` is null for guests or { name, role } when logged in, `onLogout` runs "Log out"
const Navbar = ({ user, onLogout }) => {
  return (
    <header className="rn-root">
      <nav className="rn-navbar" aria-label="Main navigation">
        {/* logo - a light and a dark version, CSS shows the one for the current theme */}
        <Link to="/" className="rn-logo" aria-label="REACHNID home">
          <img className="rn-logo-img rn-logo-light" src="/img/logo-light.webp" alt="" />
          <img className="rn-logo-img rn-logo-dark" src="/img/logo-dark.webp" alt="" />
        </Link>

        {/* page links */}
        <ul className="rn-nav-links">
          {LINKS.filter((l) => canSee(user, l.role)).map((l) => (
            <li key={l.to}>
              <NavLink to={l.to} end={l.to === '/'}>
                {l.label}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="rn-nav-actions">
          {/* logged in: profile icon + name (link to the profile) and log out, guest: sign in & up */}
          {user ? (
            <>
              <NavLink to="/profile" className="rn-profile-link" title="Your profile and settings">
                <Avatar name={user.name} avatar={user.avatar} className="rn-profile-icon" />
                <span className="rn-user-name">
                  {user.name}
                  {user.role === 'admin' && <span className="rn-role-tag">Admin</span>}
                </span>
              </NavLink>
              <button type="button" className="rn-pill" onClick={onLogout}>
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="rn-user-name rn-signin-link">
                Sign in
              </Link>
              <Link to="/register" className="rn-pill">
                Sign up
              </Link>
            </>
          )}
        </div>
      </nav>
    </header>
  );
};

//=============================================================
//                          EXPORTS
//=============================================================

export default Navbar;
