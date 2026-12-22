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
