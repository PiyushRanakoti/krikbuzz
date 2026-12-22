const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname, '..');
test('required HTTP and WebSocket routes are mounted', () => {
  const server = fs.readFileSync(path.join(root, 'server.js'), 'utf8');
  const auth = fs.readFileSync(path.join(root, 'routes/auth.js'), 'utf8');
  const matches = fs.readFileSync(path.join(root, 'routes/matches.js'), 'utf8');
  const social = fs.readFileSync(path.join(root, 'routes/social.js'), 'utf8');
  const admin = fs.readFileSync(path.join(root, 'routes/admin.js'), 'utf8');
  const hub = fs.readFileSync(path.join(root, 'ws/hub.js'), 'utf8');
  for (const text of [server, auth, matches, social, admin, hub]) assert.ok(text.length > 0);
  for (const route of ["'/api/health'", "'/signup'", "'/login'", "'/'", "'/:id/balls'", "'/:id/predictions'", "'/:id/leaderboard'", "'/:id/chat'", "'/:id/ask'", "'/:id/simulate'", "'/ws'"]) {
    assert.ok([server, auth, matches, social, admin, hub].some(source => source.includes(route)), `Missing ${route}`);
  }
});
