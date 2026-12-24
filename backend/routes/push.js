const express = require('express');
const wrap = require('../middleware/wrap');
const { validSubscription, subscribe, unsubscribe, getPublicKey } = require('../services/push');
const router = express.Router();

router.get('/key', (_req, res) => res.json({ publicKey: getPublicKey() }));
router.post('/subscribe', wrap(async (req, res) => {
  if (!validSubscription(req.body?.subscription)) return res.status(400).json({ error: 'Invalid push subscription' });
  if (!await subscribe(req.body.subscription)) return res.status(503).json({ error: 'Notifications are full right now' });
  res.status(201).json({ ok: true });
}));
router.post('/unsubscribe', wrap(async (req, res) => {
  await unsubscribe(req.body?.endpoint);
  res.json({ ok: true });
}));
module.exports = router;
