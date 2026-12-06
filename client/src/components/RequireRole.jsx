// RequireRole.jsx - shows a page only to users with a high enough role
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

// import the router link & the role check
import { Link } from 'react-router-dom';
import { canSee } from '../utils/roles.js';

//=============================================================
//                         COMPONENT
//=============================================================

// <RequireRole user={user} role="user">…</RequireRole> - role is 'user' or 'admin'
const RequireRole = ({ user, role, children }) => {
  if (canSee(user, role)) return children;

  // a signed-in user who isn't an admin
  if (user) {
    return (
      <main className="page-main">
        <section className="content-panel admin-locked">
          <h1>Admins only</h1>
          <p>You need an admin account to open this page.</p>
          <Link className="game-button" to="/">
            Back to home
          </Link>
        </section>
      </main>
    );
  }

  // a visitor - invite them to join
  return (
    <main className="page-main">
      <section className="content-panel admin-locked">
        <h1>Members only</h1>
        <p>
          {role === 'admin'
            ? 'Sign in with an admin account to open this page.'
            : 'Create a free account or sign in to see this page.'}
        </p>
        <div className="locked-actions">
          {role !== 'admin' && (
            <Link className="game-button" to="/register">
              Sign up
            </Link>
          )}
          <Link className="locked-link" to="/login">
            Sign in
          </Link>
        </div>
      </section>
    </main>
  );
};

//=============================================================
//                          EXPORTS
//=============================================================

export default RequireRole;
