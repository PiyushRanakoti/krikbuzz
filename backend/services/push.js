const webpush = require('web-push');
const { PushKey, PushSubscription } = require('../db/models');

// Only real browser push services are accepted, so the server cannot be made to call other addresses.
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/;
const MAX_SUBSCRIPTIONS = 5000;
let publicKey = null;

// The signing keys are created on first start and kept in the database, so nothing needs configuring.
async function initPush() {
  const fresh = webpush.generateVAPIDKeys();
  const keys = await PushKey.findOneAndUpdate({ name: 'vapid' },
    { $setOnInsert: { publicKey: fresh.publicKey, privateKey: fresh.privateKey } }, { upsert: true, new: true }).lean();
  webpush.setVapidDetails(`mailto:${process.env.ADMIN_EMAIL || 'admin@krikbuzz.test'}`, keys.publicKey, keys.privateKey);
  publicKey = keys.publicKey;
}

function validSubscription(sub) {
  try {
    const url = new URL(sub.endpoint);
    return url.protocol === 'https:' && PUSH_HOSTS.test(url.hostname) && typeof sub.keys.p256dh === 'string' && typeof sub.keys.auth === 'string';
  } catch { return false; }
}

async function subscribe(sub) {
  if (await PushSubscription.countDocuments() >= MAX_SUBSCRIPTIONS) return false;
  await PushSubscription.updateOne({ endpoint: sub.endpoint }, { $set: { keys: { p256dh: sub.keys.p256dh, auth: sub.keys.auth } } }, { upsert: true });
  return true;
}
const unsubscribe = endpoint => PushSubscription.deleteOne({ endpoint: String(endpoint) });

// Called after the ball is already broadcast, and never awaited by the simulator.
async function notifyWicket(ball) {
  const payload = JSON.stringify({ title: `Wicket! ${ball.batter} is out`, body: `${ball.battingTeam}, over ${ball.over}.${ball.ball}. Bowled by ${ball.bowler}.` });
  const subs = await PushSubscription.find().lean();
  for (let i = 0; i < subs.length; i += 100) {
    await Promise.all(subs.slice(i, i + 100).map(sub => webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, payload, { TTL: 60, timeout: 5000 })
      .catch(err => (err.statusCode === 404 || err.statusCode === 410 ? unsubscribe(sub.endpoint) : null)))); // Drop expired ones.
  }
}
module.exports = { initPush, validSubscription, subscribe, unsubscribe, notifyWicket, getPublicKey: () => publicKey };
