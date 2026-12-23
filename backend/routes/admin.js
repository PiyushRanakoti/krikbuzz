const express = require('express');
const { auth, adminOnly } = require('../middleware/auth');
const wrap = require('../middleware/wrap');
const knownMatch = require('../middleware/knownMatch');
const { addNextDelivery } = require('../simulator/simulator');
const router = express.Router();
router.param('id', knownMatch);
router.post('/:id/simulate', auth, adminOnly, wrap(async (_req, res) => {
  const ball = await addNextDelivery();
  res.status(201).json({ ball });
}));
module.exports = router;
