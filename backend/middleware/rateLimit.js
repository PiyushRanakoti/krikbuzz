const { take } = require('../services/rateLimit');
const wrap = require('./wrap');

// Render sits behind Cloudflare, which sets cf-connecting-ip to the real visitor.
const clientIp = req => req.headers['cf-connecting-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket.remoteAddress;

// `by` can add to the IP, for example an email. With `failuresOnly`, only 401 answers are counted.
module.exports = ({ name, max, windowMs, message, by, failuresOnly }) => wrap(async (req, res, next) => {
  const release = await take(`${name}:${clientIp(req)}:${by ? by(req) : ''}`, max, windowMs);
  if (!release) return res.set('Retry-After', String(Math.ceil(windowMs / 1000))).status(429).json({ error: message });
  if (failuresOnly) res.on('finish', () => { if (res.statusCode !== 401) release(); });
  next();
});
