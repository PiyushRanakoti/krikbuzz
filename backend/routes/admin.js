const express = require('express');
const { auth, adminOnly } = require('../middleware/auth');
const { addNextDelivery } = require('../simulator/simulator');
const router = express.Router();
router.post('/:id/simulate', auth, adminOnly, async (req, res) => {
  const ball = await addNextDelivery();
  res.status(201).json({ ball });
});
module.exports = router;
