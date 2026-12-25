// Redis pub/sub between server instances. Without REDIS_URL everything stays in this process.
const { createClient } = require('redis');

const CHANNEL = 'krikbuzz:events';
let publisher = null, subscriber = null, deliver = () => {};

function connect(name) {
  const client = createClient({ url: process.env.REDIS_URL, disableOfflineQueue: true }); // Fail at once while disconnected.
  let failing = false;
  client.on('error', err => { if (!failing) console.warn(`Redis ${name}:`, err.message); failing = true; }); // It reconnects by itself.
  client.on('ready', () => { failing = false; console.log(`Redis ${name} connected`); });
  return client;
}

function startBus(onEvent) {
  deliver = onEvent;
  if (!process.env.REDIS_URL || publisher) return;
  try {
    publisher = connect('publisher');
    subscriber = connect('subscriber');
    publisher.connect().catch(() => {});
    subscriber.connect()
      .then(() => subscriber.subscribe(CHANNEL, message => deliver(JSON.parse(message))))
      .catch(err => console.warn('Redis subscribe failed:', err.message));
  } catch (err) { console.warn('Redis is not used:', err.message); }
}

// Every instance, including this one, receives the event from Redis. If publishing fails, deliver here.
function publish(event) {
  if (!publisher?.isReady) return deliver(event);
  publisher.publish(CHANNEL, JSON.stringify(event)).catch(() => deliver(event));
}

const enabled = () => Boolean(process.env.REDIS_URL);
const healthy = () => Boolean(publisher?.isReady && subscriber?.isReady);

// The chat limit shared by all instances: 5 messages in any 10 seconds. Returns null if Redis cannot answer.
const LIMIT = `redis.call('ZREMRANGEBYSCORE', KEYS[1], 0, ARGV[1] - 10000)
if redis.call('ZCARD', KEYS[1]) >= 5 then return 0 end
redis.call('ZADD', KEYS[1], ARGV[1], ARGV[2])
redis.call('PEXPIRE', KEYS[1], 10000)
return 1`;
async function sharedChatLimit(userId, now = Date.now()) {
  if (!publisher?.isReady) return null;
  try {
    return await publisher.eval(LIMIT, { keys: [`krikbuzz:chat:${userId}`], arguments: [String(now), `${now}-${Math.random()}`] }) === 1;
  } catch { return null; }
}

module.exports = { startBus, publish, enabled, healthy, sharedChatLimit };
