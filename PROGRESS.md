# Progress

## Done in prototype
- [x] Repository layout and separate package manifests.
- [x] Mongo connection from `MONGODB_URI`; seed fan/admin users.
- [x] Signup/login, bcrypt, 12-hour JWT, fan signup and server-side role checks.
- [x] Fixed two-innings 20-over delivery script and serialized transactional simulator.
- [x] Pure score and prediction scoring functions.
- [x] WebSocket hub with subscribe-before-replay queue, sequence filtering and heartbeat.
- [x] Predictions with transactional over lock, unique per-user/over/loop index, settlement and leaderboard.
- [x] Chat, per-user 5-per-10-second rate limit, local blocklist and AI moderation path.
- [x] MongoDB-backed shared Gemini quota, batched/reused commentary, fact-based Ask Match and fallbacks.
- [x] React mobile UI, polling scoreboard, WebSocket ball/chat feed and reconnecting client.
- [x] README, architecture notes, 30-day retention schedule and test harnesses.

## Tested here
- [x] `node --check` on all backend JavaScript files.
- [x] `node --test backend/tests/*.test.js`: 9 passed, 2 skipped (live HTTP/WebSocket tests need `TEST_BASE_URL`).
- [ ] Dependency installation: attempted, but npm registry DNS failed (`EAI_AGAIN registry.npmjs.org`) in this workspace.
- [ ] Frontend production build: not run because dependencies could not be downloaded.
- [ ] Atlas-backed HTTP/WebSocket integration and 50-client latency test: requires Replit Secrets and a running instance.
- [ ] Gemini API calls: requires a valid `GEMINI_API_KEY`; verify the requested model is enabled for that key.

## Next steps
1. Add `MONGODB_URI`, `JWT_SECRET`, `GEMINI_API_KEY`, `GEMINI_MODEL`, `ADMIN_PASSWORD`, and `FAN_PASSWORD` to Replit Secrets.
2. Run `npm run install:all`, `npm test`, `npm run build`, then `npm start` in Replit.
3. Set `TEST_BASE_URL` to the running app URL and run `npm test --prefix backend` for live HTTP/WebSocket contract tests.
4. Run `npm run test:load --prefix backend` and verify score progression, prediction locking/settlement, chat 429/422, AI fallback and replay after reconnect.

## Audit and UI redesign (23 Dec 2026)
Run locally against MongoDB 8.0 (single-node replica set), no Gemini key.
- Passed: `npm test` with TEST_BASE_URL (11/11); 50 WebSocket clients, 0 missed/duplicate/out-of-order balls; prediction save, duplicate and locked-over rejection, scoring; replay and seq after restart; chat 429; frontend build; UI in Chrome at 360px and 1280px.
- Redesigned frontend: green theme, bottom tabs on phones, login sheet, short history on first load, Vite proxy now defaults to port 3000.

### Fixed afterwards
Login crash and async error handling; cricket rules in the match script; `nonStriker` saved; commentary on WebSocket balls and no saved templates; Ask the match answers and refusals; email validation; 404s; 6-hour retention; more tests; file explanations in README. Result: 15/15 tests with TEST_BASE_URL, 50 clients with 0 missed balls, p95 12 ms locally.

### Still open
- Redis scaling, innings summary and bonus features not built.
- No live link yet.
- Gemini calls never exercised (no key here).
- Not run on Replit or Atlas.
