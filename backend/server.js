require('dotenv').config();
const dns = require("dns");
dns.setServers(["8.8.8.8", "1.1.1.1"]);
const path = require('path');
const cluster = require('cluster');
const express = require('express');
const http = require('http');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const connectDB = require('./db/connect');
const { User, Ball, Chat } = require('./db/models');
const authRoutes = require('./routes/auth');
const matchRoutes = require('./routes/matches');
const socialRoutes = require('./routes/social');
const adminRoutes = require('./routes/admin');
const pushRoutes = require('./routes/push');
const { initPush } = require('./services/push');
const { attachWebSocket } = require('./ws/hub');
const { startSimulator } = require('./simulator/simulator');

// The test accounts always match the environment variables, even if they already existed.
async function seedUsers() {
  if (!process.env.ADMIN_PASSWORD || !process.env.FAN_PASSWORD) throw new Error('ADMIN_PASSWORD and FAN_PASSWORD are required for seed logins. Add them to your environment variables.');
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@krikbuzz.test').toLowerCase();
  const fanEmail = (process.env.FAN_EMAIL || 'fan@krikbuzz.test').toLowerCase();
  await User.updateOne({ email: adminEmail }, { $setOnInsert: { email: adminEmail, name: 'Test Admin' }, $set: { role: 'admin', passwordHash: await bcrypt.hash(process.env.ADMIN_PASSWORD, 12) } }, { upsert: true });
  await User.updateOne({ email: fanEmail }, { $setOnInsert: { email: fanEmail, name: 'Test Fan' }, $set: { role: 'fan', passwordHash: await bcrypt.hash(process.env.FAN_PASSWORD, 12) } }, { upsert: true });
}
// With REDIS_URL set, INSTANCES copies of the server share one port and pass events through Redis.
const INSTANCES = process.env.REDIS_URL ? Math.min(Math.max(Math.floor(Number(process.env.INSTANCES)) || 1, 1), 4) : 1;
// Exactly one copy bowls the balls. SIMULATOR=off makes a separately started server a follower.
const LEADER = cluster.isWorker ? process.env.LEADER === '1' : process.env.SIMULATOR !== 'off';

function supervise() {
  const roles = new Map();
  const fork = leader => roles.set(cluster.fork({ LEADER: leader ? '1' : '0' }).id, leader);
  cluster.once('listening', () => { for (let i = 1; i < INSTANCES; i++) fork(false); }); // The leader sets up the database first.
  cluster.on('exit', worker => {
    const leader = roles.get(worker.id);
    roles.delete(worker.id);
    setTimeout(() => fork(leader), 2000);
  });
  fork(process.env.SIMULATOR !== 'off');
}

async function main() {
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing. Add it to your environment variables.');
  await connectDB();
  if (LEADER) await seedUsers();
  await initPush();
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '32kb' }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
  app.get('/api/time', (_req, res) => res.json({ now: Date.now() })); // For measuring delivery delay.
  app.use('/api/auth', authRoutes);
  app.use('/api/matches', matchRoutes);
  app.use('/api/matches', socialRoutes);
  app.use('/api/matches', adminRoutes);
  app.use('/api/push', pushRoutes);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));
  app.use((err, _req, res, _next) => {
    // Bad JSON and oversized bodies carry their own 4xx status.
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) console.error(err);
    res.status(status).json({ error: status === 500 ? 'Internal server error' : 'Invalid request' });
  });
  const dist = path.join(__dirname, '../frontend/dist');
  app.use(express.static(dist));
  app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html'), err => { if (err) res.status(404).send('Frontend build not found. Run npm run build.'); }));
  const server = http.createServer(app);
  attachWebSocket(server);
  const port = Number(process.env.PORT || 3000);
  server.listen(port, '0.0.0.0', () => console.log(`Krikbuzz Live listening on 0.0.0.0:${port}`));
  if (!LEADER) return;
  startSimulator();
  // Every hour, delete demo balls and chat older than 6 hours (about 8,600 balls are kept).
  // MatchState keeps seq and the script position; cached commentary is small and reused.
  const cleanup = setInterval(() => {
    const old = { matchId: 'demo', createdAt: { $lt: new Date(Date.now() - 6 * 60 * 60 * 1000) } };
    Promise.all([Ball.deleteMany(old), Chat.deleteMany(old)]).catch(err => console.error('Cleanup failed:', err.message));
  }, 60 * 60 * 1000);
  cleanup.unref?.();
}
if (cluster.isPrimary && INSTANCES > 1) supervise();
else main().catch(err => { console.error(err); process.exit(1); });
