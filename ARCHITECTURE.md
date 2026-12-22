# Architecture

## Runtime

```text
Browser (React/Vite build)
  | HTTPS/HTTP + WebSocket
  v
Single Node process (0.0.0.0:$PORT)
  |-- Express /api/auth, /api/matches
  |-- ws /ws (subscribe, replay, live fan-out, heartbeat)
  |-- static frontend/dist
  |-- simulator timer (2.5s; one serialized delivery writer)
  |-- services/ai.js (shared Gemini quota + fallbacks)
  v
MongoDB Atlas (users, match state, balls, predictions, chat, commentary)
```

## Data model

- `User`: normalized unique email, bcrypt password hash, display name, server-controlled `fan` or `admin` role.
- `MatchState`: one document per match; monotonically increasing `seq`, script `position`, loop, current innings and over. It is not deleted by retention cleanup.
- `Ball`: immutable delivery facts, unique `(matchId, seq)`, loop and innings context. `legal` determines over progress.
- `Prediction`: user, match, innings, over, loop, selected bucket, settlement points; unique `(matchId,userId,innings,over,loop)`.
- `Chat`: match, sender, text and timestamp.
- `Commentary`: generated/fallback text keyed by `(matchId,scriptIndex)` so the same scripted delivery commentary is reused on later loops.

## Delivery and replay ordering

Timer ticks and admin-triggered deliveries share a promise chain. A delivery is inserted, the state sequence and script cursor are saved, and only then is the ball broadcast. WebSocket clients subscribe to the match before querying history. While history is being sent, live deliveries are queued; replay is emitted in ascending sequence and queued deliveries are sorted and filtered against the last sequence before the connection switches to live mode. This closes the replay/live handoff race for a single process.

## Score and prediction rules

Score totals sum `runs` across all deliveries; wickets count wicket flags; legal balls alone determine overs and run rate. Prediction buckets map over runs to `0-5`, `6-10`, `11+`. Exact earns 10, adjacent earns 3, otherwise 0. Settlement occurs once six legal balls of the predicted over have been stored.

## Trade-offs and first bottlenecks at 100,000 fans

This assignment is intentionally a single-instance prototype. WebSocket fan-out is in-process and O(number of connected clients) per ball; one process and one MongoDB writer will become the first constraints. A single MongoDB query per replay client can create read pressure, and storing every delivery indefinitely is expensive (the demo retention job keeps 30 days). At 100,000 concurrent fans, add a horizontally scalable WebSocket gateway with Redis/NATS pub-sub, a durable event stream, indexes/read models for score and leaderboard, rate limiting shared across instances, and a CDN/cache for static assets. Use load tests and measured tail latency before selecting infrastructure. Multi-instance deployment also requires distributed simulator leadership/locking and the existing MongoDB-backed AI quota counter can remain shared across instances.

## Security notes

JWTs expire after 12 hours. Signup cannot set a role. Admin simulation requires a verified admin user. Secrets are environment-only. The chat blocklist is deliberately small and should be expanded/maintained; AI moderation is supplementary, not a guarantee. For public deployment, add stronger abuse controls, email verification, CSRF protections if cookie auth is introduced, and operational monitoring.
