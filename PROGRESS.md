# Progress

A short log of how the project reached its current state. Features and test results are in [README.md](README.md).

## First prototype
Accounts, a scripted two-innings simulator, WebSocket feed with replay, predictions, moderated chat, AI commentary and Ask the match, and a first React screen.

## Audit, fixes and redesign
Fixed a login crash, cricket rules in the match script, commentary on live balls, answers and refusals, email validation and 404s. Redesigned the app mobile first.

## Features added
Innings summary, offline app, wicket notifications, voice questions, sound, dark theme, admin button, runs graph, Redis pub/sub for two instances, new India v Australia script, full scorecard.

## Hardening
Faster live delivery, request limits, more tests and GitHub Actions.

## Possible next steps
Push the match list and leaderboard over the WebSocket, restrict CORS, verify email addresses, and add automatic takeover of the simulator.
