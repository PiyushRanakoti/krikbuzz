const mongoose = require('mongoose');
const { Ball, MatchState, Prediction } = require('../db/models');
const { buildMatchScript, SCRIPT_VERSION } = require('./matchScript');
const { bucketFor, scorePrediction } = require('../services/score');
const { broadcastBall, broadcastSummary } = require('../ws/hub');
const { publishSummary } = require('../services/summary');
const { notifyWicket } = require('../services/push');
const { withCommentary, prepareCommentary } = require('../services/commentary');

const MATCH_ID = 'demo';
// Pause after each innings so fans can read the summary. Set to 0 to keep balls flowing.
const BREAK_MS = Number(process.env.INNINGS_BREAK_MS ?? 10000);
let pausedUntil = 0;
let timer = null;
let advancing = Promise.resolve();
const script = buildMatchScript();

// The next ball's commentary line, read before it is bowled so sending it needs no database trip.
let upcoming = null;
function readAhead(position) {
  const scriptIndex = position % script.length;
  upcoming = { scriptIndex, line: withCommentary(MATCH_ID, [{ ...script[scriptIndex], scriptIndex }]).then(([row]) => row.commentary).catch(() => null) };
}

// Prepare commentary ahead of play, in the background.
function prepare(position) {
  prepareCommentary(MATCH_ID, script, position).catch(err => console.warn('Commentary batch failed:', err.message));
}

async function settleOver(innings, over, loop) {
  const overBalls = await Ball.find({ matchId: MATCH_ID, innings, over, loop }).lean();
  if (overBalls.filter(b => b.legal).length !== 6) return;
  const actual = bucketFor(overBalls.reduce((sum, b) => sum + (b.runs || 0), 0));
  const predictions = await Prediction.find({ matchId: MATCH_ID, innings, over, loop, settled: false });
  for (const prediction of predictions) {
    prediction.points = scorePrediction(prediction.bucket, actual);
    prediction.settled = true;
    await prediction.save();
  }
}

async function addNextDelivery() {
  // One promise chain serializes timer ticks and admin-triggered deliveries.
  const operation = advancing.then(async () => {
    const session = await mongoose.startSession();
    let ball;
    let savedState;
    try {
      await session.withTransaction(async () => {
        let state = await MatchState.findOne({ matchId: MATCH_ID }).session(session);
        if (!state) state = new MatchState({ matchId: MATCH_ID });
        // A new script starts a new match; seq keeps rising so reconnecting fans are unaffected.
        const changed = state.scriptVersion !== SCRIPT_VERSION && state.position > 0;
        state.scriptVersion = SCRIPT_VERSION;
        if (changed) state.summary = undefined;
        if (changed || state.position >= script.length) {
          state.position = 0;
          state.loop += 1;
          state.innings = 1;
          state.over = 0;
          state.ballInOver = 0;
        }
        const scriptIndex = state.position;
        const item = script[scriptIndex];
        const [created] = await Ball.create([{
          ...item, matchId: MATCH_ID, seq: state.seq + 1, loop: state.loop, scriptIndex
        }], { session });
        state.seq += 1;
        state.position += 1;
        state.innings = item.innings;
        state.over = item.over;
        state.ballInOver = item.ball;
        await state.save({ session });
        ball = created;
        savedState = state;
      });
    } finally { await session.endSession(); }

    // Persist first, then broadcast. Only saved lines are read here; the AI is never awaited.
    const ready = upcoming?.scriptIndex === ball.scriptIndex ? await upcoming.line : null;
    const [line] = ready ? [{ ...ball.toObject(), commentary: ready }] : await withCommentary(MATCH_ID, [ball.toObject()]);
    broadcastBall(MATCH_ID, { type: 'ball', ...line, sentAt: Date.now() });
    readAhead(savedState.position);
    if (ball.wicket) notifyWicket(ball).catch(err => console.warn('Wicket alert failed:', err.message));
    if (ball.seq % 10 === 0) prepare(savedState.position);
    if (ball.legal && ball.ball === 6) await settleOver(ball.innings, ball.over, ball.loop);
    // Innings over: the next scripted delivery belongs to the other innings.
    if (script[savedState.position % script.length].innings !== ball.innings) {
      pausedUntil = Date.now() + BREAK_MS;
      publishSummary(MATCH_ID, ball.loop, ball.innings, broadcastSummary).catch(err => console.warn('Summary failed:', err.message));
    }
    return ball;
  });
  advancing = operation.catch(err => console.error('Simulator delivery failed:', err));
  return operation;
}

function startSimulator() {
  if (timer) return;
  prepare(0);
  timer = setInterval(() => {
    if (Date.now() >= pausedUntil) addNextDelivery().catch(err => console.error(err));
  }, 2500);
  timer.unref?.();
}
module.exports = { addNextDelivery, startSimulator, MATCH_ID };
