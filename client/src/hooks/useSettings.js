// useSettings.js - display settings chosen on the Profile page (remembered in the browser)
// Author: Reachnid Group
// Centennial College - Fall 2026

// Each setting is written onto <html>, where the stylesheets pick it up:
//   theme     data-theme="light|dark"   every stylesheet keys its dark colours off this
//   accent    data-accent="blue|..."    the purple is swapped (see client/build-plugins/settings-css.js)
//   fontSize  style="--font-scale: 1.15" every px font size is multiplied by it (same plugin)
// A small script in index.html applies the saved settings before React loads, so the page never
// flashes the defaults first - keep its keys and numbers in step with this file.

//=============================================================
//                          IMPORTS
//=============================================================

// import react hooks
import { useEffect, useState } from 'react';

//=============================================================
//                          SETTINGS
//=============================================================

// localStorage keys ('reachnid-theme' replaced 'theme', which older versions saved as light)
const KEYS = { theme: 'reachnid-theme', accent: 'reachnid-accent', fontSize: 'reachnid-font-size' };

// theme colours - `swatch` is how each one looks on the main buttons
export const ACCENTS = [
  { id: 'purple', label: 'Purple', swatch: '#8055e8' },
  { id: 'blue', label: 'Blue', swatch: '#0076e4' },
  { id: 'red', label: 'Red', swatch: '#da2831' },
  { id: 'green', label: 'Green', swatch: '#009141' },
  { id: 'orange', label: 'Orange', swatch: '#b75d00' },
];

// font sizes - `scale` multiplies every font size on the site
export const FONT_SIZES = [
  { id: 'small', label: 'Small', scale: 0.9 },
  { id: 'default', label: 'Default', scale: 1 },
  { id: 'large', label: 'Large', scale: 1.12 },
  { id: 'xlarge', label: 'Extra large', scale: 1.25 },
];

// the site starts dark, purple and at the default size
const DEFAULTS = { theme: 'dark', accent: 'purple', fontSize: 'default' };

//=============================================================
//                          HELPERS
//=============================================================

// one saved value, or its default when it's missing, unknown or storage is blocked
function saved(key, allowed) {
  try {
    const value = localStorage.getItem(KEYS[key]);
    return allowed.includes(value) ? value : DEFAULTS[key];
  } catch {
    return DEFAULTS[key];
  }
}

function initialSettings() {
  return {
    theme: saved('theme', ['light', 'dark']),
    accent: saved(
      'accent',
      ACCENTS.map((a) => a.id),
    ),
    fontSize: saved(
      'fontSize',
      FONT_SIZES.map((f) => f.id),
    ),
  };
}

// write the settings onto <html>
function applySettings({ theme, accent, fontSize }) {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme);
  if (accent === 'purple') root.removeAttribute('data-accent');
  else root.setAttribute('data-accent', accent);
  root.style.setProperty('--font-scale', FONT_SIZES.find((f) => f.id === fontSize).scale);
}

//=============================================================
//                          EXPORTS
//=============================================================

// returns [settings, change] - change({ accent: 'blue' }) updates and remembers one or more settings
export function useSettings() {
  const [settings, setSettings] = useState(initialSettings);

  // apply the settings to the page
  useEffect(() => applySettings(settings), [settings]);

  const change = (update) => {
    setSettings((current) => ({ ...current, ...update }));
    try {
      for (const [key, value] of Object.entries(update)) localStorage.setItem(KEYS[key], value);
    } catch {
      // storage unavailable (private mode) - the settings still work for this visit
    }
  };
  return [settings, change];
}
