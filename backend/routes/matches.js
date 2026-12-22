const express = require('express');
const mongoose = require('mongoose');
const { Ball, MatchState, Prediction, Commentary } = require('../db/models');
const { auth } = require('../middleware/auth');
const { addNextDelivery } = require('../simulator/simulator');
const { summarizeBalls } = require('../services/score');
const { nextPredictionTarget } = require('../services/predictions');
const { fallbackCommentary } = require('../services/ai');
const router = express.Router();
const MATCH_ID = 'demo';

router.get('/', async (_req, res) => {
  const state = await MatchState.findOne({ matchId: MATCH_ID }).lean();
  const loop = state?.loop || 1;
  const balls = await Ball.find({ matchId: MATCH_ID, loop }).sort({ seq: 1 }).lean();
  const innings = [summarizeBalls(balls, 1), summarizeBalls(balls, 2)];
  const recentBalls = balls.slice(-12);
  const comments = await Commentary.find({ matchId: MATCH_ID, scriptIndex: { $in: recentBalls.map(b => b.scriptIndex) } }).lean();
  const byIndex = new Map(comments.map(c => [c.scriptIndex, c.text]));
  res.json([{ id: MATCH_ID, status: 'live', teams: ['Delhi Falcons', 'Mumbai Mariners'], innings, latestSeq: state?.seq || 0, loop, recentBalls: recentBalls.map(b => ({ ...b, commentary: byIndex.get(b.scriptIndex) || fallbackCommentary(b) })) }]);
});
router.get('/:id/balls', async (req, res) => {
  const rawSince = Number(req.query.since || 0);
  const since = Number.isFinite(rawSince) ? Math.max(0, Math.floor(rawSince)) : 0;
  const balls = await Ball.find({ matchId: req.params.id, seq: { $gt: since } }).sort({ seq: 1 }).lean();
  const comments = await Commentary.find({ matchId: req.params.id, scriptIndex: { $in: balls.map(b => b.scriptIndex) } }).lean();
  const byIndex = new Map(comments.map(c => [c.scriptIndex, c.text]));
  res.json({ balls: balls.map(b => ({ ...b, commentary: byIndex.get(b.scriptIndex) || fallbackCommentary(b) })) });
});
router.post('/:id/predictions', auth, async (req, res) => {
  if (req.user.role !== 'fan') return res.status(403).json({ error: 'Predictions are for fans only' });
  const { innings, over, bucket } = req.body || {};
  if (![1, 2].includes(Number(innings)) || !Number.isInteger(Number(over)) || Number(over) < 0 || !['0-5', '6-10', '11+'].includes(bucket)) return res.status(400).json({ error: 'Invalid prediction' });
  const { buildMatchScript } = require('../simulator/matchScript');
  const script = buildMatchScript();
  const session = await mongoose.startSession();
  let prediction;
  try {
    await session.withTransaction(async () => {
      const state = await MatchState.findOne({ matchId: req.params.id }).session(session);
      if (!state) { const err = new Error('Match has not started'); err.status = 409; throw err; }
      const latest = await Ball.findOne({ matchId: req.params.id }).sort({ seq: -1 }).session(session).lean();
      const nextItem = script[state.position] || script[0];
      const target = nextPredictionTarget(latest, nextItem, state.position, script.length, state.loop);
      if (Number(innings) !== target.innings || Number(over) !== target.over) { const err = new Error('That over has started or is not the next over'); err.status = 409; throw err; }
      // This write conflicts with the simulator's state write if an over starts concurrently.
      await MatchState.updateOne({ matchId: req.params.id }, { $inc: { predictionChecks: 1 } }, { session });
      [prediction] = await Prediction.create([{ matchId: req.params.id, userId: req.user._id, innings: Number(innings), over: Number(over), loop: target.loop, bucket }], { session });
    });
    res.status(201).json({ prediction });
  } catch (err) {
    if (err.status) return res.status(err.status).json({ error: err.message });
    res.status(err.code === 11000 ? 409 : 500).json({ error: err.code === 11000 ? 'Prediction already submitted for this over' : 'Could not save prediction' });
  } finally { await session.endSession(); }
});
router.get('/:id/leaderboard', async (req, res) => {
  const rows = await Prediction.aggregate([
    { $match: { matchId: req.params.id } },
    { $group: { _id: '$userId', points: { $sum: '$points' }, predictions: { $sum: 1 } } },
    { $sort: { points: -1, predictions: -1 } }, { $limit: 50 },
    { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
    { $unwind: '$user' }, { $project: { name: '$user.name', points: 1, predictions: 1 } }
  ]);
  res.json({ leaderboard: rows });
});
module.exports = router;
