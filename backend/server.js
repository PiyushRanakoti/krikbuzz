require('dotenv').config();
const dns = require("dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);
const path = require('path');
const express = require('express');
const http = require('http');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const connectDB = require('./db/connect');
const { User, Ball, Commentary, Chat } = require('./db/models');
const authRoutes = require('./routes/auth');
const matchRoutes = require('./routes/matches');
const socialRoutes = require('./routes/social');
const adminRoutes = require('./routes/admin');
const { attachWebSocket } = require('./ws/hub');
const { startSimulator } = require('./simulator/simulator');

async function seedUsers() {
  if (!process.env.ADMIN_PASSWORD || !process.env.FAN_PASSWORD) throw new Error('ADMIN_PASSWORD and FAN_PASSWORD are required for seed logins. Add them to Replit Secrets.');
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@krikbuzz.test').toLowerCase();
  const fanEmail = (process.env.FAN_EMAIL || 'fan@krikbuzz.test').toLowerCase();
  await User.updateOne({ email: adminEmail }, { $setOnInsert: { email: adminEmail, name: 'Test Admin', role: 'admin', passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12) } }, { upsert: true });
  await User.updateOne({ email: fanEmail }, { $setOnInsert: { email: fanEmail, name: 'Test Fan', role: 'fan', passwordHash: await bcrypt.hash(process.env.FAN_PASSWORD, 12) } }, { upsert: true });
}
async function main() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing. Add it to Replit Secrets.');
  await connectDB();
  await seedUsers();
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '32kb' }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes);
  app.use('/api/matches', matchRoutes);
  app.use('/api/matches', socialRoutes);
  app.use('/api/matches', adminRoutes);
  app.use((err, _req, res, _next) => { console.error(err); res.status(500).json({ error: 'Internal server error' }); });
  const dist = path.join(__dirname, '../frontend/dist');
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html'), err => { if (err) res.status(404).send('Frontend build not found. Run npm run build.'); }));
  const server = http.createServer(app);
  attachWebSocket(server);
  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => console.log(`Krikbuzz Live listening on 0.0.0.0:${port}`));
  startSimulator();
  // Retain 30 days of demo deliveries; seq and simulator position live separately in MatchState.
  const cleanup = setInterval(async () => {
    const cutoff = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    await Promise.all([Ball.deleteMany({ matchId: 'demo', createdAt: { $lt: cutoff } }),
      Commentary.deleteMany({ matchId: 'demo', createdAt: { $lt: cutoff } }), Chat.deleteMany({ matchId: 'demo', createdAt: { $lt: cutoff } })]);
  }, 24 * 60 * 60 * 1000);
  cleanup.unref?.();
}
main().catch(err => { console.error(err); process.exit(1); });
