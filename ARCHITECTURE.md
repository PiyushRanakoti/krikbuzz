# Architecture

## 1. Overview

Krikbuzz Live runs its backend as **one Node.js process** with a MongoDB database. That process serves the REST API and the WebSocket on one port and runs the match simulator. In the deployed setup, Vercel hosts the React app and the backend runs on Render. Locally, the backend can also serve the built app.

```mermaid
flowchart LR
  subgraph Fans
    W[React web app<br/>phone or desktop]
  end
  V[Vercel<br/>static React app]
  subgraph Node["Render: one Node.js process"]
    API[REST API<br/>Express]
    HUB[WebSocket hub<br/>ws]
    SIM[Ball simulator<br/>every 2.5 s]
    AI[AI service<br/>quota and timeout]
  end
  DB[(MongoDB)]
  G[Google Gemini]

  W -->|page| V
  W -->|HTTPS| API
  W <-->|/ws| HUB
  SIM -->|save ball| DB
  SIM -->|broadcast| HUB
  API <--> DB
  HUB -->|replay| DB
  API --> AI
  SIM -.background commentary.-> AI
  AI --> G
```

<img src="docs/images/desktop.png" width="760" alt="The match centre on desktop">

## 2. Data model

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
  }
  BALL {
    string matchId
    int seq "unique per match"
    int loop
    int innings
    int over
    int ball
    string batter
    string nonStriker
    string bowler
    int runs
    int batRuns
    int extras
    string extraType
    bool wicket
    bool legal
    int scriptIndex
  }
  PREDICTION {
    objectId userId
    int innings
    int over
    int loop
    string bucket
    int points
    bool settled
  }
  CHAT {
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

A seventh collection, `AiUsage`, counts Gemini calls per minute and per day and expires old counters.

| Unique index | Guarantees |
|---|---|
| `User.email` | One account per email |
| `Ball (matchId, seq)` | No two balls share a sequence number |
| `Prediction (matchId, userId, innings, over, loop)` | One prediction per fan per over |
| `Commentary (matchId, scriptIndex)` | One line per scripted delivery |

## 3. How a ball reaches a fan

```mermaid
sequenceDiagram
  participant S as Simulator
  participant D as MongoDB
  participant H as WebSocket hub
  participant F as Fans
  participant A as Gemini

  S->>D: transaction: insert ball, advance seq and position
  S->>D: read saved commentary line
  S->>H: broadcast ball
  H->>F: {"type":"ball","seq":n, ...}
  Note over S,A: Every 10 balls, in the background
  S-)A: ask for up to 20 upcoming lines
  A-)D: save lines for later balls
  S->>D: after 6 legal balls, score predictions
```

The ball is saved before it is sent, so anything a fan has seen can be replayed. The simulator never waits for the AI. If no saved line exists, a template line is sent.

Timer ticks and admin "simulate" calls share one promise chain, so two balls cannot take the same sequence number.

## 4. Reconnect and replay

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

Subscribing **before** reading history is what prevents a gap between replay and live. The hub drops any queued ball already sent, so there are no duplicates.

- The server pings every 30 seconds and closes connections that do not reply.
- The client reconnects after 1 second, doubling up to 10 seconds.
- On first load the app fetches only recent history, enough for the current innings.

## 5. Predictions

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

The lock is decided by the server. The check and the insert run in one database transaction that also writes to `MatchState`, so it conflicts with a simulator write that starts the over at the same moment.

Over totals include wides, no-balls and byes. The leaderboard shows the top 50 by total points.

## 6. AI design

### Commentary
- Only the batter, bowler, runs, wicket and extra type of each ball are sent.
- Lines are requested ahead of play, 20 at a time.
- Only valid AI output is saved; templates are never cached.
- Saved lines are reused on later loops.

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

How invented statistics are limited:
1. The server does all the arithmetic. The model only rewords facts.
2. Any answer containing a number that is not in the facts is discarded.
3. Questions about the future or other subjects are refused.

The number check cannot catch a correct number attached to the wrong player, or a number written as a word.

Facts cover the current loop of the match only.

### Moderation
A local blocklist runs first, then Gemini classifies the message. If Gemini is unavailable or out of quota, only the blocklist applies (it fails open).

### Quota
12 calls a minute and 450 a day, shared by all three features, with an 8-second timeout.

### Innings summary

After the last ball of an innings, the server computes three highlights (top batter, best bowler, biggest over) and asks Gemini to reword them; a line with a number not in its source highlight is rejected, and the computed lines are used if the AI is unavailable or slow (8 seconds). The finished summary is then saved on `MatchState` and sent once as a `summary` WebSocket message, and the app shows it until the fan closes it. The simulator pauses for `INNINGS_BREAK_MS` (default 10 seconds).

### Offline scorecard

A service worker caches the app files, and the app keeps the last match data in the browser's local storage. Without a network it shows that saved score, marked as offline.

### Wicket notifications

After a wicket is broadcast, the server sends a Web Push message to every subscribed browser in batches of 100, without delaying the next ball. Only known push services are accepted as addresses, expired subscriptions are deleted, and there is a cap of 5,000. At 100,000 fans this would move to a queue with separate workers.

## 7. Security

- Passwords are hashed with bcrypt (cost 12).
- Tokens expire after 12 hours.
- Roles are checked on the server from the database record; sign-up cannot set a role.
- Request bodies are limited to 32 KB and WebSocket frames to 4 KB.
- Chat and questions are treated as untrusted data in AI prompts.
- React escapes chat text, so it is not run as HTML.
- Secrets come from environment variables only.
- Request limits (429 with `Retry-After`), shared through Redis when it is on:

| Request | Limit |
|---|---|
| Chat message | 5 in 10 seconds per user |
| Failed login | 10 per 5 minutes per IP and email, 100 per IP |
| Sign-up | 50 per 10 minutes per IP |
| Ask the match | 30 per minute per IP |

Only failed logins count, so a correct password is never used up. The limits are loose on purpose, so that many people testing from one network are not blocked. The visitor's IP is read from `cf-connecting-ip`, which Cloudflare sets in front of Render; on a host without such a proxy the header could be forged.

Not yet in place: a restricted CORS origin; email verification.

## 8. Trade-offs

| Choice | Benefit | Cost |
|---|---|---|
| One instance by default; more with Redis | Simple to run, scaling is a setting | Only one instance bowls, so it has no failover to another |
| In-memory fan-out | Fast, no extra service | Cannot run two instances |
| MongoDB transactions | Safe locking and sequencing | Needs a replica set |
| Scripted match | Repeatable and testable | Same match every loop; the chase always falls short |
| Client totals the score from the balls it holds | Score changes with the ball, no request per ball | The same maths exists in the client and server |
| 6-hour retention | Small database | Older balls cannot be replayed |
| Limits in Redis or memory | No database writes | Without Redis they reset on restart |

## 9. What breaks first at 100,000 fans

In the order expected (not load-tested):

1. **Polling.** Every client asks for the match list and leaderboard every 5 seconds, which is about 20,000 requests a second to each. Every one reads and totals data. Fix: cache both on the server, or push them over the WebSocket.
2. **WebSocket fan-out.** One process sends every ball to every socket in a loop. Fix: several gateway instances behind a load balancer. The Redis pub/sub link between them is built (`services/bus.js`); hosting them on separate machines is not set up.
3. **Reconnect storms.** After an outage, every client asks for replay at once. Fix: an in-memory buffer of recent balls, and random delay before reconnecting.
4. **Chat volume.** Each message goes to everyone and may call the AI. Fix: chat rooms, a separate service and queued moderation.
5. **Simulator ownership.** With several instances, only one may produce balls. Fix: a leader lock.

## 10. Testing

| Area | How it is tested |
|---|---|
| Score maths, scoring, rate limit, replay merge | Unit tests |
| Match script follows cricket rules | Unit test |
| Endpoints, roles, errors, locking, scoring, reconnect | Live tests with `TEST_BASE_URL` |
| 50 concurrent clients, 10 reconnecting | `tests/ws-load.js` |

GitHub Actions runs the tests and the frontend build on every push.

Not covered by automated tests: Gemini responses, quota exhaustion and simulator restart.
