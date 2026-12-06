// usePageTracking.js - tells the server which page was opened, for the dashboard's traffic charts
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../utils/api.js';

//=============================================================
//                          HELPERS
//=============================================================

// a random id kept in this browser, so the dashboard can count unique visitors
// (no name or personal data - clearing site data makes a new one)
function visitorId() {
  const KEY = 'arcade-visitor';
  try {
    let id = localStorage.getItem(KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(KEY, id);
    }
    return id;
  } catch {
    // storage blocked (private mode etc.) - count this page load on its own
    return crypto.randomUUID();
  }
}

//=============================================================
//                           HOOK
//=============================================================

// record a page view each time the path changes; `ready` waits until the session is known
export function usePageTracking(ready) {
  const { pathname } = useLocation();

  useEffect(() => {
    if (!ready) return;
    // fire and forget - a failed request never affects the page
    api('POST', '/visits', { path: pathname.slice(0, 100), visitor: visitorId() });
  }, [pathname, ready]);
}
