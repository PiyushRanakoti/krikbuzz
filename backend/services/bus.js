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

// A sliding-window limit shared by all instances: `max` hits in any `windowMs`.
// Returns the id of the hit, false when the limit is reached, or null if Redis cannot answer.
const LIMIT = `redis.call('ZREMRANGEBYSCORE', KEYS[1], 0, ARGV[1] - ARGV[4])
if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[3]) then return 0 end
redis.call('ZADD', KEYS[1], ARGV[1], ARGV[2])
redis.call('PEXPIRE', KEYS[1], ARGV[4])
return 1`;
async function sharedTake(key, max, windowMs, now = Date.now()) {
  if (!publisher?.isReady) return null;
  const id = `${now}-${Math.random()}`;
  try {
    const allowed = await publisher.eval(LIMIT, { keys: [`krikbuzz:${key}`], arguments: [String(now), id, String(max), String(windowMs)] });
    return allowed === 1 ? id : false;
  } catch { return null; }
}

// Gives a hit back, for limits that only count failures.
function sharedRelease(key, id) {
  if (publisher?.isReady) publisher.zRem(`krikbuzz:${key}`, id).catch(() => {});
}

module.exports = { startBus, publish, enabled, healthy, sharedTake, sharedRelease };
