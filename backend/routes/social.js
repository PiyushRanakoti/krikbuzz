const express = require('express');
const { Chat, Ball, MatchState, Commentary } = require('../db/models');
const { auth } = require('../middleware/auth');
const { broadcastChat } = require('../ws/hub');
const { askWithFacts, moderateText } = require('../services/ai');
const { allowChatMessage } = require('../services/chatRateLimit');
const { isLocallyBlocked } = require('../services/moderation');
const { buildMatchFacts } = require('../services/score');
const router = express.Router();
const windows = new Map();

router.get('/:id/chat', async (req, res) => {
  const messages = await Chat.find({ matchId: req.params.id }).sort({ createdAt: -1 }).limit(50).lean();
  res.json({ messages: messages.reverse().map(m => ({ id: m._id, name: m.name, text: m.text, createdAt: m.createdAt })) });
});
router.post('/:id/chat', auth, async (req, res) => {
  const text = String(req.body?.text || '').trim();
  if (!text || text.length > 400) return res.status(400).json({ error: 'Message must be 1–400 characters' });
  const key = req.user._id.toString();
  if (!allowChatMessage(windows, key)) return res.status(429).json({ error: 'Maximum 5 messages per 10 seconds' });
  if (isLocallyBlocked(text)) return res.status(422).json({ error: 'Message blocked by moderation' });
  if (!await moderateText(text)) return res.status(422).json({ error: 'Message blocked by moderation' });
  const message = await Chat.create({ matchId: req.params.id, userId: req.user._id, name: req.user.name, text });
  const result = { id: message._id, name: message.name, text: message.text, createdAt: message.createdAt };
  broadcastChat(req.params.id, result);
  res.status(201).json({ message: result });
});
router.post('/:id/ask', async (req, res) => {
  const question = String(req.body?.question || '').trim();
  if (!question || question.length > 500) return res.status(400).json({ error: 'Question must be 1–500 characters' });
  const state = await MatchState.findOne({ matchId: req.params.id }).lean();
  const balls = await Ball.find({ matchId: req.params.id, loop: state?.loop || 1 }).sort({ seq: 1 }).lean();
  const facts = buildMatchFacts(balls, state);
  res.json({ answer: await askWithFacts(question, facts) });
});
module.exports = router;
