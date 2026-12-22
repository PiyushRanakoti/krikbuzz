# Krikbuzz Live

A JavaScript-only, single-instance cricket match centre. The `demo` match is driven by a fixed local T20 delivery script and persisted in MongoDB Atlas; it does not use an external cricket data provider.

## Setup

1. Create a MongoDB Atlas database and allow the Replit deployment to connect to it.
2. Add these values in **Replit → Tools → Secrets** (do not commit actual values):
   - `MONGODB_URI` — required Atlas connection string.
   - `JWT_SECRET` — long random signing secret.
   - `GEMINI_API_KEY` — Google AI Studio key (optional; template fallbacks work without it).
   - `GEMINI_MODEL` — `gemini-3.5-flash-lite` (kept configurable as requested).
   - `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `FAN_EMAIL`, `FAN_PASSWORD` — required seed credentials (use the test values shown below or replace them).
   - `PORT` — optional; defaults to `3000`.
3. In the Replit Shell run `npm run install:all`, then `npm run build`, then `npm start`.
4. The backend binds to `0.0.0.0` and serves the API, WebSocket, and `frontend/dist` on the same port.

For local development, copy `.env.example` to `backend/.env`, fill the values, install both folders, run the backend in one terminal (`npm start --prefix backend`) and the frontend in another (`npm run dev --prefix frontend`). Vite proxies `/api` and `/ws` to port 3000.

## Seed logins

Seed accounts are created only when those email addresses do not already exist:

- Admin: `admin@krikbuzz.test` / `AdminPass123!`
- Fan: `fan@krikbuzz.test` / `FanPass123!`

Use private passwords in Replit Secrets before exposing the app publicly; the values below are for local assignment testing only. Signup always creates a `fan`; role checks are server-side.

## Tests

- `npm test` — deterministic score maths, prediction locking, rate limiting, replay merge, moderation and route smoke tests. Live HTTP/WebSocket contract tests run when `TEST_BASE_URL` is set.
- `npm run test:load --prefix backend` — connects 50 WebSocket clients to a running server and reports received-ball counts and delivery age. Run after configuring MongoDB and starting the app.
- The MongoDB-backed endpoint, concurrency, replay and load checks require a live Atlas database and are not claimed as executed in this workspace.

## Feature status / verification log

- [x] JavaScript-only backend and React/Vite/Tailwind frontend scaffold.
- [x] Auth routes, bcrypt hashes, 12-hour JWTs, fan signup and admin seed.
- [x] Fixed two-innings delivery generator, persisted sequence/position, serialized manual and timed delivery advancement.
- [x] Scorecard calculations from persisted delivery rows; legal balls only for overs and run rate.
- [x] WebSocket subscribe-before-replay design, sequence filtering, heartbeat and client reconnect.
- [x] Predictions, unique per-user/over/loop index, over settlement scoring and leaderboard.
- [x] Chat endpoint, per-user 5-per-10-second limit, local blocklist and AI moderation fallback.
- [x] AI service centralizes model calls, quota guard, timeout, batched commentary and fact-grounded Ask Match fallback.
- [x] Mobile-first UI, labels, keyboard-operable native controls, loading/empty/error/reconnect states.
- [ ] Live Atlas integration and 50-client latency must be verified after adding `MONGODB_URI` in Replit Secrets. Set `TEST_BASE_URL` to the running app URL to enable the live endpoint/WebSocket tests.
- [ ] Google Gemini behavior/quota must be verified with a valid `GEMINI_API_KEY`; the requested model name is configurable and may need adjustment if it is not enabled for the key.

Local verification performed while preparing this project: Node syntax checks on backend JavaScript files. Runtime integration is pending the user-provided MongoDB URI and API key.

## AI usage log

All Gemini requests go through `backend/services/ai.js`. The configured model defaults to `gemini-3.5-flash-lite`. A MongoDB-backed shared quota counter allows at most 12 calls in a UTC minute bucket and 450 per UTC day, with an 8-second request timeout. Commentary requests are made asynchronously in batches of 20 deliveries; deliveries are saved and broadcast first. When AI is absent, limited, or errors, deterministic commentary/answer templates are used. Chat and user questions are passed as untrusted content. Ask Match facts are calculated by the server and generated answers are rejected if they contain a number absent from the fact payload.

## Data retention

A daily cleanup removes `demo` balls, commentary and chat older than 30 days. `MatchState` is retained, so the simulator sequence and script position continue after cleanup and restarts. Historical replay is consequently limited to the retained window.
