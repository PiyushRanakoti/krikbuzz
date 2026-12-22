const mongoose = require('mongoose');
const { Ball, MatchState, Prediction } = require('../db/models');
const { buildMatchScript } = require('./matchScript');
const { bucketFor, scorePrediction } = require('../services/score');
const { broadcastBall } = require('../ws/hub');
const { generateCommentaryBatch } = require('../services/ai');

const MATCH_ID = 'demo';
let timer = null;
let advancing = Promise.resolve();
const script = buildMatchScript();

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
        if (state.position >= script.length) {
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

    // Persist first, then broadcast. AI work never blocks the delivery.
    broadcastBall(MATCH_ID, { type: 'ball', ...ball.toObject() });
    if (ball.seq % 20 === 0 || savedState.position === script.length) {
      Ball.find({ matchId: MATCH_ID, loop: ball.loop }).sort({ seq: -1 }).limit(20).lean()
        .then(rows => rows.reverse()).then(rows => generateCommentaryBatch(rows))
        .catch(err => console.warn('Commentary batch failed:', err.message));
    }
    if (ball.legal && ball.ball === 6) await settleOver(ball.innings, ball.over, ball.loop);
    return ball;
  });
  advancing = operation.catch(err => console.error('Simulator delivery failed:', err));
  return operation;
}

function startSimulator() {
  if (timer) return;
  timer = setInterval(() => addNextDelivery().catch(err => console.error(err)), 2500);
  timer.unref?.();
}
module.exports = { addNextDelivery, startSimulator, MATCH_ID };
