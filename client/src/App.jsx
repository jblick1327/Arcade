// App.jsx - top-level layout with the nav bar and page routes
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

// import react hooks & the router
import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';

// import the API helper
import { api } from './utils/api.js';

// import the nav bar
import Navbar from './components/Navbar.jsx';

// import the role guard & page-view tracking
import RequireRole from './components/RequireRole.jsx';
import { usePageTracking } from './hooks/usePageTracking.js';

// import pages
import Home from './pages/Home.jsx';
import Games from './pages/Games.jsx';
import Play from './pages/Play.jsx';
import Leaderboard from './pages/Leaderboard.jsx';
import Auth from './pages/Auth.jsx';
import About from './pages/About.jsx';
import Contact from './pages/Contact.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Profile from './pages/Profile.jsx';

//=============================================================
//                         COMPONENT
//=============================================================

// root component - owns the signed-in user and passes it down to the pages
// Visitors see Home, Games and sign in/up; users also see Leaderboard, About, Contact and
// their Profile; admins also see the Dashboard (see utils/roles.js)
const App = () => {
  const [user, setUser] = useState(undefined); // undefined = still loading, null = guest

  // ask the server who is signed in (the session cookie is sent automatically)
  useEffect(() => {
    api('GET', '/me').then((r) => setUser(r.data ? r.data.user : null));
  }, []);

  // count page views for the dashboard, once we know who is signed in
  usePageTracking(user !== undefined);

  // end the session and fall back to guest mode
  async function logout() {
    await api('POST', '/auth/logout');
    setUser(null);
  }

  // still checking the session
  if (user === undefined) {
    return (
      <div className="site-shell">
        <main>
          <p>Loading…</p>
        </main>
      </div>
    );
  }

  return (
    <div className="site-shell">
      {/* nav bar */}
      <Navbar user={user} onLogout={logout} />

      {/* pages */}
      <Routes>
        <Route path="/" element={<Home user={user} />} />
        <Route path="/login" element={<Auth setUser={setUser} />} />
        <Route path="/register" element={<Auth setUser={setUser} />} />
        <Route path="/play" element={<Games user={user} />} />
        <Route path="/play/:slug" element={<Play user={user} />} />

        {/* signed-in users */}
        <Route
          path="/leaderboard"
          element={
            <RequireRole user={user} role="user">
              <Leaderboard />
            </RequireRole>
          }
        />
        <Route
          path="/about"
          element={
            <RequireRole user={user} role="user">
              <About />
            </RequireRole>
          }
        />
        <Route
          path="/contact"
          element={
            <RequireRole user={user} role="user">
              <Contact user={user} />
            </RequireRole>
          }
        />
        <Route
          path="/profile"
          element={
            <RequireRole user={user} role="user">
              <Profile user={user} setUser={setUser} />
            </RequireRole>
          }
        />

        {/* admins */}
        <Route
          path="/dashboard"
          element={
            <RequireRole user={user} role="admin">
              <Dashboard user={user} />
            </RequireRole>
          }
        />
        <Route path="/admin" element={<Navigate to="/dashboard" replace />} />

        <Route
          path="*"
          element={
            <main>
              <p>Page not found</p>
            </main>
          }
        />
      </Routes>
    </div>
  );
};

//=============================================================
//                          EXPORTS
//=============================================================

export default App;
