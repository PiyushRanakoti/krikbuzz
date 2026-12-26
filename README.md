# Krikbuzz Live

[![tests](https://github.com/PiyushRanakoti/krikbuzz/actions/workflows/tests.yml/badge.svg)](https://github.com/PiyushRanakoti/krikbuzz/actions/workflows/tests.yml)

A mobile-first, real-time cricket match centre: live scoreboard, ball-by-ball AI commentary, next-over predictions with a leaderboard, moderated fan chat and "Ask the match" by text or voice.

A built-in simulator plays a scripted India v Australia T20 match (match id `demo`), one ball every 2.5 seconds, looping forever. The players are real, but the match and every ball in it are invented. No external cricket data is used.

**Live app:** https://krikbuzz-ai.vercel.app

**API and WebSocket:** https://krikbuzz-1-9odb.onrender.com ([health check](https://krikbuzz-1-9odb.onrender.com/api/health))

| Live score (phone) | Predictions | Fan chat |
|---|---|---|
| <img src="docs/images/mobile-live.png" width="240" alt="Live scoreboard on a phone"> | <img src="docs/images/mobile-predict.png" width="240" alt="Prediction and leaderboard screen"> | <img src="docs/images/mobile-chat.png" width="240" alt="Fan chat screen"> |

<img src="docs/images/desktop.png" width="760" alt="Desktop layout">

See [ARCHITECTURE.md](ARCHITECTURE.md) for diagrams, the data model and trade-offs.

## Features

- Live score, batters, bowler, this over, and a runs graph with one line for each innings.
- Full scorecard for both innings: every batter and bowler, folded closed until opened.
- Ball-by-ball commentary, runs-per-over chart and an innings summary with three highlights.
- Predictions on the next over (10 points exact, 3 for the next bucket) with a live leaderboard.
- Fan chat with a limit of 5 messages in 10 seconds and moderation.
- "Ask the match" answers from match data, by typing or speaking, and can read the answer aloud.
- Limits on failed logins, sign-ups and questions.
- Installable app with an offline scorecard, wicket notifications, sound effects and a dark theme.
- Admin button to bowl the next ball.

## Tech stack

| Layer | Used |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS |
| Backend | Node.js, Express, `ws` |
| Database | MongoDB (Mongoose) |
| Auth | bcrypt, JWT bearer tokens |
| AI | Google Gemini (`gemini-3.5-flash-lite` by default) |

JavaScript only.

## Setup

You need Node.js 20 or newer and a MongoDB database that supports transactions (MongoDB Atlas, or a local replica set).

```bash
git clone https://github.com/PiyushRanakoti/krikbuzz.git
cd krikbuzz
cp .env.example backend/.env    # then fill in real values
npm run install:all
npm run build
npm start                       # http://localhost:3000
```

When the frontend has been built, the backend also serves it, so one address runs the whole app locally.

### Environment variables

| Name | Needed | Purpose |
|---|---|---|
| `MONGODB_URI` | Yes | Database connection string |
| `JWT_SECRET` | Yes | Long random string that signs tokens |
| `ADMIN_PASSWORD`, `FAN_PASSWORD` | Yes | Passwords for the seeded accounts |
| `ADMIN_EMAIL`, `FAN_EMAIL` | No | Seeded account emails |
| `GEMINI_API_KEY` | No | Without it, template commentary and answers are used |
| `GEMINI_MODEL` | No | Model name |
| `PORT` | No | Defaults to 3000 |
| `REDIS_URL` | No | Turns on Redis pub/sub between instances |
| `INSTANCES` | No | Copies of the server on one port (1 to 4), used only with `REDIS_URL` |
| `SIMULATOR` | No | `off` makes a separately started server a follower that bowls no balls |
| `INNINGS_BREAK_MS` | No | Pause between innings, default 10000; `0` turns it off |
| `VITE_API_URL` | No | Frontend build only: backend address when hosted separately |

Never commit `.env`; it is listed in `.gitignore`.

### Development mode

Run these in two terminals, then open `http://localhost:5173`:

```bash
cd backend && node server.js
cd frontend && npm run dev
```

Vite forwards `/api` and `/ws` to port 3000. For another port, start Vite with `BACKEND_PORT` set.

### Deployment

The backend runs on Render and the frontend on Vercel.

**Render (backend)**

| Setting | Value |
|---|---|
| Root Directory | `backend` |
| Build Command | `npm install` |
| Start Command | `node server.js` |
| Health Check Path | `/api/health` |

Add `MONGODB_URI`, `JWT_SECRET`, `ADMIN_PASSWORD`, `FAN_PASSWORD` and `GEMINI_API_KEY` under Environment. Do not set `PORT`. In MongoDB Atlas, allow `0.0.0.0/0` under Network Access and use a strong database password.

**Vercel (frontend)**

Set Root Directory to `frontend` and add `VITE_API_URL=https://krikbuzz-1-9odb.onrender.com`. Redeploy after changing it, as it is read at build time.

The live setup runs the Render service in Singapore with MongoDB Atlas in Mumbai, and sets `INNINGS_BREAK_MS=0`. Keep the two regions close: each ball needs several database trips. Run only one backend against a database, because each one bowls its own balls.

A free Render service sleeps after 15 minutes without incoming traffic, which stops the match until the next visit. An uptime monitor that requests `/api/health` every 10 minutes prevents this.

## Innings summary and offline use

When an innings ends, three highlights are computed from the stored balls and shown in the app. By default no balls are bowled for about 10 seconds (`INNINGS_BREAK_MS`); the live site sets it to `0`, so the match never pauses.

The app can be added to a phone's home screen. Without a network it opens and shows the last scorecard saved on that device.

## Alerts, sound and theme

If the first load takes more than a few seconds, the app says the server is waking up. Voice questions need a browser with speech recognition, such as Google Chrome; elsewhere the question can be typed.

The header buttons switch sound effects, wicket notifications and the dark theme. Sounds start after the first tap, as browsers require. Notifications use Web Push; the signing keys are created on first start and stored in the database. On iPhone, add the app to the home screen before turning them on.

## Running two instances (Redis)

With `REDIS_URL` set, every ball, chat message and innings summary goes through Redis pub/sub, so fans connected to different instances see the same match. The request limits are shared too. One instance bowls; the others only serve fans. If a ball is missed on the way through Redis, or Redis is down, instances read it from MongoDB.

**One service (as on Render):** set `REDIS_URL` and `INSTANCES=2`. Node starts two processes sharing one port. This is two instances on one machine: it shows the design but adds no hardware.

**Two separate servers on your computer** (with Redis running locally):

```bash
cd backend
REDIS_URL=redis://127.0.0.1:6379 node server.js
# in a second terminal
REDIS_URL=redis://127.0.0.1:6379 PORT=3001 SIMULATOR=off node server.js
```

A fan on `ws://localhost:3001/ws?matchId=demo` receives the balls bowled by the first server. With Redis on, the load test reports `clientsPerInstance`.

## Test logins

| Role | Email | Password |
|---|---|---|
| Fan | `fan@krikbuzz.test` | `FanPass123!` |
| Admin | `admin@krikbuzz.test` | `AdminPass123!` |

These apply when the values in `.env.example` are kept. Each time the server starts, these two accounts are created or reset to match the environment variables. Sign-up always creates a fan.

## API

| Method and path | Auth | Body or query | Result |
|---|---|---|---|
| `GET /api/health` | None | | `{ "status": "ok" }` |
| `GET /api/push/key` | None | | `{publicKey}` |
| `POST /api/push/subscribe`, `/unsubscribe` | None | `{subscription}` or `{endpoint}` | Turns wicket alerts on or off |
| `POST /api/auth/signup` | None | `{email, password, name}` | `{token, user}` |
| `POST /api/auth/login` | None | `{email, password}` | `{token, user}` |
| `GET /api/matches` | None | | Match list with scores |
| `GET /api/matches/:id/balls` | None | `?since=<seq>` | `{balls}` after `seq` |
| `POST /api/matches/:id/predictions` | Fan | `{innings, over, bucket}` | 201, or 409 if locked or repeated |
| `GET /api/matches/:id/leaderboard` | None | | `{leaderboard}` |
| `GET /api/matches/:id/chat` | None | | Last 50 messages |
| `POST /api/matches/:id/chat` | Any user | `{text}` | 201, 422 if blocked, 429 if too fast |
| `POST /api/matches/:id/ask` | None | `{question}` | `{answer}` |
| `POST /api/matches/:id/simulate` | Admin | | Bowls the next ball |
| `WS /ws?matchId=<id>&since=<seq>` | None | | `ball` and `chat` messages |

`innings` is 1 or 2. `over` counts from 0 to 19. `bucket` is `0-5`, `6-10` or `11+`.

## Tests

```bash
npm test                                   # unit tests; live tests are skipped
TEST_BASE_URL=http://localhost:3000 npm test   # also HTTP and WebSocket tests
npm run test:load --prefix backend         # 50 WebSocket clients, 10 of them reconnect
npm run test:load --prefix backend -- wss://krikbuzz-1-9odb.onrender.com
```

GitHub Actions runs all of these on every push, against a fresh MongoDB replica set (`.github/workflows/tests.yml`). Gemini is not called there.

In PowerShell, set the variable first: `$env:TEST_BASE_URL="http://localhost:3000"; npm test`.

The HTTP and WebSocket tests cover sign-up roles, bad tokens, limits, prediction locking, scoring a predicted over, the login limit, and replay after `since`. They add test accounts and bowl extra balls, so run them against a local database.

Last local run (MongoDB 8.0, no Gemini key): 18 of 18 tests passed. In the 50-client run, 10 clients disconnected and reconnected, no client missed or repeated a ball, and the slowest live delivery took 14 ms.

**Live link, 25 December 2026** (50 WebSocket clients run from India against the Render server in Singapore, with MongoDB Atlas in Mumbai): all 50 connected, and 10 of them disconnected and reconnected. No client missed a ball, including the ones bowled while it was away, and none arrived twice or out of order. Live delivery time, from saving a ball to receiving it and corrected for clock difference, averaged 279 ms; 95th percentile 312 ms, slowest 329 ms. This is one run of about 25 seconds.

**Live link with two instances** (same day and setup, `REDIS_URL` set and `INSTANCES=2` on the one Render service): the 50 clients split 26 and 24 between the instances, 10 reconnected, and none missed, repeated or received a ball out of order. Delivery time averaged 309 ms; 95th percentile 334 ms, slowest 702 ms.

## Walkthrough answers

### How does a reconnecting fan get the missed balls?

Every ball has an increasing `seq`. The client remembers the last one and reconnects with `/ws?matchId=demo&since=<seq>`, waiting 1 second and doubling up to 10. The server adds the socket to the live list **before** reading history, so balls bowled during the replay are queued, not lost. It sends saved balls in batches of 500, then the queued ones, skipping any already sent. Balls older than 6 hours are deleted and cannot be replayed.

### How is the AI stopped from inventing stats?

For "Ask the match", the server computes the facts from stored balls and Gemini only words the answer. Every number in the reply must also appear in those facts, otherwise a template answer built from the same facts is used. Questions the data cannot answer are refused. The limit of this check: it confirms each number exists in the facts, not that it is attached to the right player. Commentary is written from that ball's own fields only.

### What breaks first at 100,000 fans?

Polling: every client requests the match list and leaderboard every 5 seconds, about 20,000 requests a second for each. Next is one process sending every ball to every socket. The fixes are to cache or push that data, then run several WebSocket servers linked by Redis pub/sub (already built, below), with one of them producing balls. This is reasoning from the design, not a measurement. See [ARCHITECTURE.md](ARCHITECTURE.md#9-what-breaks-first-at-100000-fans).

## Feature status

| Requirement | Status |
|---|---|
| M1 Auth and roles | Done, tested |
| M2 Live feed and scorecard | Done, tested |
| M3 Realtime and replay | Done, tested; 50-client run on the live link above |
| M4 Predictions and leaderboard | Done, tested |
| M5 Chat, rate limit, AI moderation | Done, tested on the live site with Gemini |
| M6 AI commentary and Ask the match | Done, tested on the live site with Gemini |
| M7 Mobile UI and accessibility | Done, checked at phone and desktop widths |
| G1 Redis scaling | Done: running live as two processes in one Render service; two separate servers tested locally |
| G2 AI innings summary | Done, tested |
| Bonus: offline scorecard (PWA) | Done, tested |
| Bonus: wicket push notifications | Done, tested |
| Bonus: voice Ask the match | Done, tested |

The automated tests cover the non-AI paths. Gemini features, notifications and voice were checked by hand.

## AI usage log

**AI inside the app.** Every Gemini call goes through `backend/services/ai.js`, limited to 12 calls a minute and 450 a day with an 8-second timeout.

| Use | What is sent | Fallback |
|---|---|---|
| Commentary | Facts of up to 20 upcoming balls | Template line |
| Chat moderation | The message text | Local blocklist only |
| Innings summary | Three computed highlights | The computed highlights |
| Ask the match | Server-computed facts and the question | Template answer or refusal |

**AI used to build the project.** An AI coding assistant (Claude) was used to audit the code, fix backend issues, redesign the frontend, build features, write tests and draft this documentation.

## Project files

**Backend**
- `server.js`: starts the database, seed users, routes, WebSocket, simulator and cleanup.
- `db/`: MongoDB connection and schemas.
- `middleware/`: token and role checks, async error handling, unknown-match 404.
- `routes/`: `auth.js`, `matches.js`, `social.js` (chat and ask), `admin.js`, `push.js`.
- `services/score.js`: score maths, match facts and prediction points.
- `services/predictions.js`: which over is open.
- `services/ai.js`: Gemini calls, quota and timeout. `answers.js`: non-AI answers. `commentary.js`: cached and template lines.
- `services/rateLimit.js`, `moderation.js`: request limits and chat blocklist. `summary.js`: innings highlights. `push.js`: wicket notifications.
- `simulator/`: the scripted match and the 2.5-second ball loop.
- `ws/`: replay, live fan-out and heartbeat.
- `tests/`: unit tests, live tests and the 50-client script.

**Frontend (`src/`)**
- `main.jsx`, `index.css`: entry point and shared styles.
- `pages/App.jsx`: layout and data loading.
- `api/client.js`: requests and login storage.
- `hooks/useMatchSocket.js`: WebSocket with auto-reconnect.
- `components/`: scoreboard, chart, commentary, predictions, leaderboard, chat, text and voice ask, innings summary, admin button, login and tabs. `RunsChart.jsx` draws the two-innings graph. `stats.js` works out player figures.

## Data retention

Every hour, `demo` balls and chat older than 6 hours are deleted (about 8,600 balls are kept). The sequence number and script position are stored separately, so they continue after cleanup and restarts.
