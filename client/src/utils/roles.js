// roles.js - who can see what on the site
// Author: Reachnid Group
// Centennial College - Fall 2026

// visitor = not signed in: the landing page, the games and sign in / sign up
// user    = signed in: also the leaderboard, About Us, Contact and their profile
// admin   = also the dashboard
// The server checks admin routes itself; this file only decides which pages and links to show.

//=============================================================
//                          EXPORTS
//=============================================================

const RANK = { visitor: 0, user: 1, admin: 2 };

// the signed-in user (or null) -> 'visitor' | 'user' | 'admin'
export const roleOf = (user) => (!user ? 'visitor' : user.role === 'admin' ? 'admin' : 'user');

// true when `user` has at least the role `needed`
export const canSee = (user, needed) => RANK[roleOf(user)] >= RANK[needed];
