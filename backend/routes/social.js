const express = require('express');
const { Chat, Ball, MatchState } = require('../db/models');
const { auth } = require('../middleware/auth');
const { broadcastChat } = require('../ws/hub');
const { askWithFacts, moderateText } = require('../services/ai');
const { take } = require('../services/rateLimit');
const limit = require('../middleware/rateLimit');
const { isLocallyBlocked } = require('../services/moderation');
const { buildMatchFacts } = require('../services/score');
const wrap = require('../middleware/wrap');
const knownMatch = require('../middleware/knownMatch');
const router = express.Router();
router.param('id', knownMatch);
const askLimit = limit({ name: 'ask', max: 30, windowMs: 60 * 1000, message: 'Too many questions. Try again in a minute.' });

router.get('/:id/chat', wrap(async (req, res) => {
  const messages = await Chat.find({ matchId: req.params.id }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ messages: messages.reverse().map(m => ({ id: m._id, name: m.name, text: m.text, createdAt: m.createdAt })) });
}));
router.post('/:id/chat', auth, wrap(async (req, res) => {
  const text = String(req.body?.text || '').trim();
  if (!text || text.length > 400) return res.status(400).json({ error: 'Message must be 1–400 characters' });
  if (!await take(`chat:${req.user._id}`, 5, 10000)) return res.status(429).json({ error: 'Maximum 5 messages per 10 seconds' });
  if (isLocallyBlocked(text)) return res.status(422).json({ error: 'Message blocked by moderation' });
  if (!await moderateText(text)) return res.status(422).json({ error: 'Message blocked by moderation' });
  const message = await Chat.create({ matchId: req.params.id, userId: req.user._id, name: req.user.name, text });
  const result = { id: message._id, name: message.name, text: message.text, createdAt: message.createdAt };
  broadcastChat(req.params.id, result);
  res.status(201).json({ message: result });
}));
router.post('/:id/ask', askLimit, wrap(async (req, res) => {
  const question = String(req.body?.question || '').trim();
  if (!question || question.length > 500) return res.status(400).json({ error: 'Question must be 1–500 characters' });
  const state = await MatchState.findOne({ matchId: req.params.id }).lean();
  const balls = await Ball.find({ matchId: req.params.id, loop: state?.loop || 1 }).sort({ seq: 1 }).lean();
  res.json({ answer: await askWithFacts(question, buildMatchFacts(balls)) });
}));
module.exports = router;
