const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User } = require('../db/models');
const wrap = require('../middleware/wrap');
const router = express.Router();
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const isText = value => typeof value === 'string' && value.trim().length > 0;
function issueToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, { expiresIn: '12h' });
}
router.post('/signup', async (req, res) => {
  try {
    const { email, password, name } = req.body || {};
    if (![email, password, name].every(isText) || !EMAIL.test(email.trim()) || password.length < 8 || name.length > 60) return res.status(400).json({ error: 'Name, valid email and password (8+ characters) required' });
    const user = await User.create({ email, passwordHash: await bcrypt.hash(password, 12), name, role: 'fan' });
    res.status(201).json({ token: issueToken(user), user: { id: user._id, email: user.email, name: user.name, role: user.role } });
  } catch (err) { res.status(err.code === 11000 ? 409 : 500).json({ error: err.code === 11000 ? 'Email already registered' : 'Signup failed' }); }
});
router.post('/login', wrap(async (req, res) => {
  const { email, password } = req.body || {};
  if (!isText(email) || !isText(password)) return res.status(400).json({ error: 'Email and password required' });
  const user = await User.findOne({ email: email.trim().toLowerCase() });
  if (!user || !await bcrypt.compare(password, user.passwordHash)) return res.status(401).json({ error: 'Invalid email or password' });
  res.json({ token: issueToken(user), user: { id: user._id, email: user.email, name: user.name, role: user.role } });
}));
module.exports = router;
