// security_headers.js - middleware that adds the browser security headers to every response
// Author: Reachnid Group
// Centennial College - Fall 2026

// What each header does:
//   Content-Security-Policy  which scripts, styles, fonts etc. a page may load (blocks injected
//                            scripts), and frame-ancestors: only our own pages may frame us
//                            (stops other sites overlaying the login page - "clickjacking")
//   X-Content-Type-Options   browsers must trust our Content-Type and never guess one
//   X-Frame-Options          the older form of frame-ancestors, for old browsers
//   Referrer-Policy          other sites only see our domain, never full page paths
//   Strict-Transport-Security  (production only) browsers always use HTTPS for the site
//
// The games under /games/ are written by many people and may load anything, so they only get
// the framing and sniffing rules, not the full policy.

//=============================================================
//                          IMPORTS
//=============================================================

import fs from 'node:fs';
import { createHash } from 'node:crypto';

//=============================================================
//                          HELPERS
//=============================================================

// 'sha256-...' for every inline <script> in the built index.html, so exactly those may run
// (index.html has one, which applies the saved theme before the page draws)
function inlineScriptHashes(indexFile) {
  let html;
  try {
    html = fs.readFileSync(indexFile, 'utf8');
  } catch {
    return []; // not built yet (e.g. while `npm run dev` serves the client through Vite)
  }
  // browsers turn Windows line endings into \n before hashing, so do the same
  // (a Windows checkout builds index.html with \r\n; Render's Linux build doesn't)
  return [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(
    ([, code]) =>
      `'sha256-${createHash('sha256').update(code.replace(/\r\n?/g, '\n')).digest('base64')}'`,
  );
}

// the policy for the site itself
function sitePolicy(indexFile) {
  return [
    "default-src 'self'",
    `script-src 'self' ${inlineScriptHashes(indexFile).join(' ')}`.trim(),
    // React sets style="" attributes, and pages.css pulls fonts from Google
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    // data: for the avatar preview before it is uploaded
    "img-src 'self' data:",
    "connect-src 'self'",
    "frame-src 'self'",
    "frame-ancestors 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ].join('; ');
}

//=============================================================
//                         MIDDLEWARE
//=============================================================

// securityHeaders({ indexFile, production })
//   indexFile  - the built client/dist/index.html (read once, when the server starts)
//   production - also send Strict-Transport-Security (the site is only served over HTTPS there)
export function securityHeaders({ indexFile, production }) {
  const policy = sitePolicy(indexFile);

  return (req, res, next) => {
    const isGame = req.path.startsWith('/games/') || req.path.startsWith('/sdk/');
    res.set({
      'Content-Security-Policy': isGame ? "frame-ancestors 'self'" : policy,
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'SAMEORIGIN',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
    });
    if (production) res.set('Strict-Transport-Security', 'max-age=15552000');
    next();
  };
}
