// security_headers.test.js - tests for the browser security headers
// Author: Reachnid Group
// Centennial College - Fall 2026

//=============================================================
//                          IMPORTS
//=============================================================

import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';

// import the code being tested
import { securityHeaders } from '../middleware/security_headers.js';

//=============================================================
//                          HELPERS
//=============================================================

// run the middleware for one path and return the headers it set
function headersFor(middleware, reqPath) {
  const headers = {};
  const res = { set: (h, v) => Object.assign(headers, typeof h === 'string' ? { [h]: v } : h) };
  middleware({ path: reqPath }, res, () => {});
  return headers;
}

// a built index.html with one inline script, written with Windows line endings
function writeIndex(script) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'arcade-csp-'));
  const file = path.join(dir, 'index.html');
  const html = `<html>\n<head>\n<script>${script}</script>\n<script type="module" src="/a.js"></script>\n</head></html>`;
  fs.writeFileSync(file, html.replace(/\n/g, '\r\n'));
  return file;
}

//=============================================================
//                           TESTS
//=============================================================

test('the site policy allows exactly the inline script, hashed as the browser sees it', () => {
  const script = '\n  document.documentElement.dataset.theme = "dark";\n';
  const middleware = securityHeaders({ indexFile: writeIndex(script), production: false });
  const policy = headersFor(middleware, '/profile')['Content-Security-Policy'];

  // browsers hash the script with \n line endings, whatever the file on disk uses
  const expected = createHash('sha256').update(script).digest('base64');
  assert.match(
    policy,
    new RegExp(`script-src 'self' 'sha256-${expected.replace(/[+/]/g, '\\$&')}'`),
  );
  assert.doesNotMatch(policy, /unsafe-inline'[^;]*script|script-src[^;]*unsafe-inline/);
  assert.match(policy, /frame-ancestors 'self'/);
  assert.match(policy, /object-src 'none'/);
});

test('games only get the framing rule, and every response gets the basic headers', () => {
  const middleware = securityHeaders({ indexFile: writeIndex(''), production: false });
  const game = headersFor(middleware, '/games/snake/index.html');
  assert.equal(game['Content-Security-Policy'], "frame-ancestors 'self'");
  for (const headers of [game, headersFor(middleware, '/api/games')]) {
    assert.equal(headers['X-Content-Type-Options'], 'nosniff');
    assert.equal(headers['X-Frame-Options'], 'SAMEORIGIN');
    assert.equal(headers['Strict-Transport-Security'], undefined);
  }
});

test('production also asks browsers to always use HTTPS', () => {
  const middleware = securityHeaders({ indexFile: writeIndex(''), production: true });
  assert.match(headersFor(middleware, '/')['Strict-Transport-Security'], /max-age=\d+/);
});
