# Architecture

How Krikbuzz Live is built, why, and where its limits are. Setup and the API are in [README.md](README.md).

## Contents

1. [System overview](#1-system-overview)
2. [Backend modules](#2-backend-modules)
3. [Start-up](#3-start-up)
4. [Data model](#4-data-model)
5. [The simulator](#5-the-simulator)
6. [How a ball reaches a fan](#6-how-a-ball-reaches-a-fan)
7. [Reconnect and replay](#7-reconnect-and-replay)
8. [Running several instances](#8-running-several-instances)
9. [Predictions](#9-predictions)
10. [AI design](#10-ai-design)
11. [Frontend](#11-frontend)
12. [Security](#12-security)
13. [What breaks first at 100,000 fans](#13-what-breaks-first-at-100000-fans)
14. [Trade-offs](#14-trade-offs)
15. [Testing and CI](#15-testing-and-ci)

## 1. System overview

The backend is a Node.js server with a MongoDB database. It serves the REST API and the WebSocket on one port and runs the match simulator. Vercel hosts the React app and Render runs the backend. The live site runs two processes of the backend, linked by Redis. Without `REDIS_URL` it is a single process.

```mermaid
flowchart LR
  subgraph Fans
    W[React web app<br/>phone or desktop]
  end
  V[Vercel<br/>static files]
  subgraph R["Render: one service"]
    L[Leader process<br/>API, WebSocket, simulator]
    F[Follower process<br/>API, WebSocket]
  end
  RD[(Redis<br/>pub/sub and limits)]
  DB[(MongoDB Atlas)]
  G[Google Gemini]
  P[Browser push service]

  W -->|page and assets| V
  W -->|HTTPS| R
  W <-->|/ws| R
  L -->|publish| RD
  RD -->|events| L
  RD -->|events| F
  L <--> DB
  F <--> DB
  L --> G
  F --> G
  L --> P
  P -->|wicket alert| W
```

<img src="docs/images/desktop.png" width="760" alt="The match centre on desktop">

## 2. Backend modules

| Module | Responsibility |
|---|---|
| `server.js` | Start-up, seeded users, routes, static files, error handler, cleanup, process supervision |
| `db/` | MongoDB connection and schemas |
| `middleware/auth.js` | Reads the bearer token, loads the user, admin check |
| `middleware/rateLimit.js` | Answers 429 when a limit is reached |
| `middleware/knownMatch.js`, `wrap.js` | 404 for unknown matches; passes async errors to the error handler |
| `routes/` | HTTP endpoints |
| `simulator/matchScript.js` | The scripted match as a list of deliveries |
| `simulator/simulator.js` | Bowls a ball, broadcasts it, settles overs, triggers summary and alerts |
| `ws/hub.js`, `replay.js` | Sockets, replay, fan-out, heartbeat |
| `services/score.js`, `predictions.js` | Pure functions: score maths, match facts, points, open over |
| `services/ai.js`, `answers.js`, `commentary.js`, `summary.js`, `moderation.js` | AI calls and their fallbacks |
| `services/bus.js`, `rateLimit.js` | Redis pub/sub and request limits |
| `services/push.js` | Web Push subscriptions and wicket alerts |

The score and prediction rules are pure functions, so they are tested without a database.

## 3. Start-up

```mermaid
flowchart TD
  A[Read environment] --> B{REDIS_URL set and INSTANCES above 1?}
  B -- yes --> C[Primary process forks a leader,<br/>then followers once it listens]
  B -- no --> D[One process]
  C --> E[Each process connects to MongoDB]
  D --> E
  E --> F[Leader creates or resets the test accounts]
  F --> G[Load or create push signing keys]
  G --> H[Start HTTP and WebSocket]
  H --> I[Leader starts the simulator and hourly cleanup]
```

If a worker process exits, the primary starts a replacement after 2 seconds with the same role. Missing `MONGODB_URI`, `JWT_SECRET` or seed passwords stop start-up with a message.

## 4. Data model

```mermaid
erDiagram
  USER ||--o{ PREDICTION : makes
  USER ||--o{ CHAT : sends
  MATCHSTATE ||--o{ BALL : produces
  BALL }o--o| COMMENTARY : "described by"

  USER {
    string email UK
    string passwordHash
    string name
    string role "fan or admin"
  }
  MATCHSTATE {
    string matchId UK
    int seq "last sequence number"
    int position "next script item"
    int loop
    int innings
    int over
    int ballInOver
    int predictionChecks "write used for locking"
    int scriptVersion
    object summary "latest innings summary"
  }
  BALL {
    string matchId
    int seq "unique per match"
    int scriptIndex
    int loop
    int innings
    int over
    int ball
    string battingTeam
    string bowlingTeam
    string batter
    string nonStriker
    string bowler
    int runs
    int batRuns
    int extras
    string extraType
    bool wicket
    string wicketType
    string dismissed
    bool legal
    date createdAt
  }
  PREDICTION {
    string matchId
    objectId userId
    int loop
    int innings
    int over
    string bucket
    int points
    bool settled
  }
  CHAT {
    string matchId
    objectId userId
    string name
    string text
    date createdAt
  }
  COMMENTARY {
    string matchId "match and script version"
    int scriptIndex
    string text
  }
```

Three more collections stand alone:

| Collection | Holds |
|---|---|
| `AiUsage` | Gemini call counters per minute and per day; MongoDB deletes them after they expire |
| `PushKey` | The VAPID key pair, created on first start |
| `PushSubscription` | One browser endpoint and its keys |

### Indexes

| Index | Purpose |
|---|---|
| `User.email` (unique) | One account per email |
| `Ball (matchId, seq)` (unique) | No two balls share a sequence number; fast replay |
| `Ball (matchId, loop, seq)` | Reads the current match without scanning older ones |
| `Prediction (matchId, userId, innings, over, loop)` (unique) | One prediction per fan per over |
| `Chat (matchId, createdAt)` | Latest messages |
| `Commentary (matchId, scriptIndex)` (unique) | One line per scripted delivery |

### Retention

The leader deletes `demo` balls and chat older than 6 hours every hour, which keeps about 8,600 balls. `seq` and the script position live on `MatchState`, so they continue after cleanup and restarts.

## 5. The simulator

The match is written as one line per over. Each code is one delivery: a digit for runs off the bat, `W`, `Wb` or `Wl` for a caught, bowled or lbw wicket, `X` for a wide, `N` for a no-ball and `B` for a bye. `buildMatchScript` turns this into 247 deliveries, working out the striker, the non-striker, the bowler and the legal-ball count.

- A timer fires every 2.5 seconds. The admin "Bowl next ball" call uses the same function.
- Both go through one promise chain, so two balls cannot take the same sequence number.
- Each ball is inserted and `MatchState` advanced in one transaction.
- After the last delivery, `loop` increases and the script starts again.
- A `SCRIPT_VERSION` number restarts the match when the script changes, and keeps old commentary from being reused.
- After an innings, the simulator pauses for `INNINGS_BREAK_MS`.

A fixed script was chosen over random balls: every run is repeatable, the rules can be tested, and commentary can be written ahead and reused.

## 6. How a ball reaches a fan

```mermaid
sequenceDiagram
  participant S as Simulator
  participant D as MongoDB
  participant H as WebSocket hub
  participant F as Fans
  participant A as Gemini

  S->>D: transaction: insert ball, advance seq and position
  S->>S: take the commentary line read before this ball
  S->>H: broadcast ball
  H->>F: {"type":"ball","seq":n, ...}
  S->>D: read the next ball's line ahead of time
  Note over S,A: Every 10 balls, in the background
  S-)A: ask for up to 20 upcoming lines
  A-)D: save lines
  S->>D: after 6 legal balls, score predictions
  S-)F: after a wicket, push notification
```

- The ball is saved **before** it is sent, so anything a fan has seen can be replayed.
- The simulator never waits for the AI. Without a saved line, a template line is sent.
- The next line is read in advance, so sending a ball does not wait on another database query.

## 7. Reconnect and replay

A client remembers the last `seq` it received and reconnects with `since=<seq>`.

```mermaid
sequenceDiagram
  participant C as Client
  participant H as Hub
  participant D as MongoDB

  C->>H: connect /ws?matchId=demo&since=120
  H->>H: subscribe client, queue live balls
  H->>D: balls with seq > 120, in batches of 500
  D-->>H: 121 to 134
  Note over H: ball 135 happens during replay and is queued
  H-->>C: 121 to 134
  H-->>C: queued 135, after removing duplicates
  H-->>C: live from 136
```

- Subscribing **before** reading history closes the gap between replay and live.
- Queued balls already sent are dropped, so there are no duplicates.
- Replay stops if the client leaves part-way.
- The server pings every 30 seconds and terminates sockets that did not answer the previous ping.
- The client ignores any `seq` it already has, reconnects after 1 second and doubles the wait up to 10.

On first load the app fetches up to 300 recent balls, which covers both innings of the current match, and opens the socket from the last one.

## 8. Running several instances

```mermaid
flowchart LR
  S[Simulator<br/>leader only] -->|publish| R[(Redis channel<br/>krikbuzz:events)]
  R --> A[Instance A<br/>its own sockets]
  R --> B[Instance B<br/>its own sockets]
  A -. missing ball .-> D[(MongoDB)]
  B -. missing ball .-> D
```

- Balls, chat messages and summaries are published to one channel. Every instance, including the sender, delivers to its own sockets from that channel.
- Redis pub/sub does not store messages. If an instance sees a jump in `seq`, it reads the missing balls from MongoDB.
- If publishing fails, the instance delivers to its own sockets directly.
- While Redis is unreachable, instances read new balls from MongoDB every 800 ms. Chat from other instances is not delivered live during that time.
- Request limits use a sliding window in a Redis sorted set, updated by a Lua script so that check and add cannot interleave. Without Redis, each process keeps its own counts.
- Only one instance bowls. There is no automatic takeover by another server: within one Render service the primary restarts a crashed leader.

Two processes on one Render service show the design but add no hardware.

## 9. Predictions

```mermaid
flowchart TD
  P[Fan sends innings, over, bucket] --> V{Valid input and fan role?}
  V -- no --> E1[400, 401 or 403]
  V -- yes --> N{Is it the next over, not yet started?}
  N -- no --> E2[409 locked]
  N -- yes --> U{Already predicted?}
  U -- yes --> E3[409 duplicate]
  U -- no --> OK[201 saved]
  OK --> S[Over completes: 6 legal balls]
  S --> R[Exact 10, adjacent 3, otherwise 0]
```

**Locking.** The server alone decides which over is open. The check and the insert run in one transaction that also increments `MatchState.predictionChecks`. The simulator writes the same document when it bowls, so a prediction that races the first ball of an over conflicts and is checked again.

**Scoring.** After the sixth legal ball, the over's total, including wides, no-balls and byes, is put into a bucket and each open prediction is scored once.

**Leaderboard.** Points are summed per user across all loops, sorted by points and then by number of predictions, top 50.

## 10. AI design

All calls go through one function, which checks the key and quota, applies an 8-second timeout and returns a fallback on any failure.

**Quota:** 12 calls a minute and 450 a day, counted in MongoDB and shared by all features and instances.

| Feature | When called | What protects accuracy | If unavailable |
|---|---|---|---|
| Commentary | Ahead of play, up to 20 lines at a time | Only that ball's fields are sent | Template line |
| Ask the match | On each question in scope | Server does the arithmetic; number check | Template answer |
| Innings summary | Once per innings | Per-line number check | Computed highlights |
| Moderation | Each chat message that passes the blocklist | Message marked as untrusted data | Blocklist only |

### Commentary
Only the batter, bowler, runs, wicket and extra type of each ball are sent. The reply must be a JSON list with one string per ball. Only valid AI text is saved, never templates, so a failed batch is tried again. Saved lines are reused on later loops, which makes AI use drop after the first one. The wording itself is not number-checked.

### Ask the match

```mermaid
flowchart LR
  Q[Question] --> F[Server computes facts<br/>from stored balls]
  F --> O{Out of scope?}
  O -- yes --> X[Refuse]
  O -- no --> L[Gemini words the answer]
  L --> C{Every number<br/>found in the facts?}
  C -- yes --> A[Answer]
  C -- no --> T[Template answer]
  L -. unavailable .-> T
```

The facts are: each innings' score, extras, balls left and every player's figures; the chase target; the last wicket; and the last ball. They cover the current loop only.

The number check cannot catch a correct number attached to the wrong player, or a number written as a word.

### Innings summary
The server picks the top batter, best bowler and biggest over. Gemini rewords them, and a line that introduces a number not in its own highlight rejects the rewrite. The summary is published only once, after the wording is settled, so the text does not change on screen. It is saved on `MatchState` for fans who join later.

### Moderation
The blocklist matches whole words, including stretched letters, spaced-out spelling and common symbol swaps, plus Hindi abuse in Latin and Devanagari script. It runs first and needs no network. Gemini then classifies what is left. If Gemini is unavailable the message is allowed: chat keeps working, at the cost of weaker filtering.

## 11. Frontend

```mermaid
flowchart TD
  APP[App: data and layout] --> SB[Scoreboard and runs graph]
  APP --> FEED[Over chart, scorecard, commentary]
  APP --> PRED[Predictions and leaderboard]
  APP --> CHAT[Chat]
  APP --> ASK[Ask by text or voice]
  APP --> HOOK[useMatchSocket]
```

### Data flow
- The score, batters, bowler, graph and scorecard are worked out from the balls held in the browser, so they change the moment a ball arrives. The server's totals are the fallback.
- The match list and leaderboard are requested every 5 seconds, again after each over, and when a summary arrives.
- Balls from the API and the socket are merged by `seq`. The app keeps the latest 320.
- Panels stay mounted when you switch tabs, so typed text and answers are kept.

### Service worker and offline use
The worker is generated at build time with the list of built files. Pages are fetched from the network first and fall back to the cached copy; built assets are served from the cache first. API requests are not cached by the worker. Instead the app saves the last match and balls in `localStorage`, and shows them with an "Offline" notice when the server cannot be reached.

### Wicket notifications
The browser subscribes with the server's public key. After a wicket is broadcast, the server sends to all subscriptions in batches of 100 without delaying the next ball. Only known push services are accepted as addresses, expired subscriptions are deleted, and there is a cap of 5,000.

### Design
Mobile first, with a green stadium theme, bottom tabs on phones and two columns on wide screens. Fonts are bundled with the app. Sounds are generated with the Web Audio API, so there are no audio files.

## 12. Security

- Passwords are hashed with bcrypt, cost 12.
- Tokens are signed JWTs that expire after 12 hours.
- Roles are read from the database on each protected request. Sign-up cannot set a role.
- Request bodies are limited to 32 KB and incoming WebSocket frames to 4 KB.
- Chat and questions are marked as untrusted data in AI prompts.
- React escapes chat text, so it is not run as HTML.
- Push endpoints are restricted to known services, so the server cannot be made to call other addresses.
- Secrets come from environment variables only.

### Request limits

| Request | Limit |
|---|---|
| Chat message | 5 in 10 seconds per user |
| Failed login | 10 per 5 minutes per IP and email, 100 per IP |
| Sign-up | 50 per 10 minutes per IP |
| Ask the match | 30 per minute per IP |

Only failed logins count. The limits are loose on purpose, so that many people testing from one network are not blocked. The visitor's IP is read from `cf-connecting-ip`, which Cloudflare sets in front of Render; on a host without such a proxy the header could be forged.

### Not in place
A restricted CORS origin, email verification, password reset, and token revocation. The test-login passwords are public so that reviewers can sign in.

## 13. What breaks first at 100,000 fans

In the order expected, from the design and not from a load test:

| Order | What fails | Why | Fix |
|---|---|---|---|
| 1 | Polling | Each client asks for the match list and leaderboard every 5 seconds: about 20,000 requests a second each, and every one reads and totals data | Cache both on the server, or push them over the WebSocket |
| 2 | Fan-out | Each process writes every ball to each of its sockets in a loop | More instances behind a load balancer; the Redis link is built, separate machines are not set up |
| 3 | Reconnect storms | After an outage, every client asks for replay at once | A buffer of recent balls in memory, and a random delay before reconnecting |
| 4 | Chat | Each message goes to everyone and may call the AI | Chat rooms, a separate service, queued moderation |
| 5 | Notifications | Sent from the simulator process, with a cap of 5,000 | A queue with separate workers |
| 6 | Single leader | Only one instance produces balls | A leader lock, so another can take over |

The largest test so far is 50 concurrent clients.

## 14. Trade-offs

| Choice | Benefit | Cost |
|---|---|---|
| WebSocket with `ws` | Small, and the protocol is plain JSON | Reconnect and replay are written by hand |
| MongoDB with transactions | Safe locking and sequencing | Needs a replica set |
| Save, then broadcast | Everything seen can be replayed | A database round trip before each send |
| Redis pub/sub, optional | Simple setup, scaling is a setting | No stored messages; gaps are filled from MongoDB |
| One leader | No duplicate balls | No failover to another server |
| Scripted match | Repeatable and testable | Same match every loop |
| Score computed in the browser too | Changes with the ball, no extra request | The same maths exists twice |
| 6-hour retention | Small database | Older balls cannot be replayed |
| Moderation fails open | Chat keeps working | Weaker filtering without AI |
| Token in `localStorage` | Simple with a separate frontend host | Readable by any script that runs on the page |

## 15. Testing and CI

| Area | How it is tested |
|---|---|
| Score maths, points, open over, rate limit, replay merge | Unit tests |
| Match script follows cricket rules | Unit tests |
| Blocklist | Unit test with words that must and must not match |
| Endpoints, roles, errors, locking, scoring, login limit, reconnect | Live tests with `TEST_BASE_URL` |
| 50 concurrent clients, 10 reconnecting | `tests/ws-load.js`, run by hand |
| Gemini features, notifications, voice, offline use | Checked by hand |

GitHub Actions runs the frontend build and the unit and live tests on each push and pull request, against a MongoDB 8 replica set.

Not covered by automated tests: Gemini responses, quota exhaustion, Redis failure, and simulator restart.
