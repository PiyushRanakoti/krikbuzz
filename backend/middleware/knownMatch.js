// Only the demo match exists.
module.exports = (req, res, next, id) => (id === 'demo' ? next() : res.status(404).json({ error: 'Match not found' }));
