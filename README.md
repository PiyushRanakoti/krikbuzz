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
- Last local run (MongoDB 8.0, no Gemini key): 15/15 tests passed with `TEST_BASE_URL`; 50 clients missed no balls. Not yet run on Atlas or Replit.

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
- [ ] Verify on Replit with Atlas.
- [ ] Verify Gemini commentary, moderation and answers with a real `GEMINI_API_KEY`.

## AI usage log

All Gemini requests go through `backend/services/ai.js`. The configured model defaults to `gemini-3.5-flash-lite`. A MongoDB-backed shared quota counter allows at most 12 calls in a UTC minute bucket and 450 per UTC day, with an 8-second request timeout. Commentary for upcoming script balls is requested in the background, 20 at a time, and only AI text is saved; deliveries are saved and broadcast first. When AI is absent, limited, or errors, deterministic commentary/answer templates are used. Chat and user questions are passed as untrusted content. Ask Match facts are calculated by the server and generated answers are rejected if they contain a number absent from the fact payload.

## Data retention

Every hour the server deletes `demo` balls and chat older than 6 hours (about 8,600 balls are kept). `MatchState` is kept, so `seq` and the script position continue after cleanup and restarts. Replay only reaches as far back as the kept window. Cached commentary is kept and reused.

## Files

**Backend**
- `server.js`: starts the database, seed users, routes, WebSocket, simulator and hourly cleanup.
- `db/connect.js`, `db/models.js`: MongoDB connection and schemas.
- `middleware/auth.js`: checks the Bearer token and the admin role. `wrap.js`: catches async errors. `knownMatch.js`: 404 for unknown match ids.
- `routes/auth.js`: signup and login. `matches.js`: match list, balls, predictions, leaderboard. `social.js`: chat and Ask the match. `admin.js`: manual simulate.
- `services/score.js`: pure score maths, match facts and prediction points. `predictions.js`: which over is open. `answers.js`: non-AI answers and refusals.
- `services/ai.js`: the only Gemini caller, with quota and timeout. `commentary.js`: cached and template commentary.
- `services/chatRateLimit.js`, `moderation.js`: message limit and blocklist.
- `simulator/matchScript.js`: the fixed T20 match. `simulator.js`: saves and broadcasts a ball every 2.5 seconds and settles predictions.
- `ws/hub.js`: WebSocket replay, live fan-out and heartbeat. `replay.js`: ordering and de-duplication.
- `tests/`: unit tests, live endpoint and WebSocket tests, and the 50-client script `ws-load.js`.

**Frontend (`src/`)**
- `main.jsx`: entry point and fonts. `index.css`: shared styles. `pages/App.jsx`: page layout and data loading.
- `api/client.js`: fetch helper and login storage. `hooks/useMatchSocket.js`: WebSocket with auto-reconnect.
- `components/`: one file per part of the screen (scoreboard, ball feed and dots, predictions, leaderboard, chat, ask, login dialog, phone tabs).
