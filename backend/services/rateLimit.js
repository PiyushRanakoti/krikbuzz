// Request limits, shared through Redis when it is there, otherwise kept in this process.
const { sharedTake, sharedRelease } = require('./bus');

const local = new Map(); // key -> times of recent hits

function takeLocal(key, max, windowMs, now = Date.now()) {
  if (local.size > 5000) for (const [k, hits] of local) if (now - hits.at(-1) > 15 * 60 * 1000) local.delete(k);
  const recent = (local.get(key) || []).filter(time => now - time < windowMs);
  local.set(key, recent);
  if (recent.length >= max) return false;
  recent.push(now);
  return now;
}

// Takes one slot. Resolves to a function that gives it back, or to null when the limit is reached.
async function take(key, max, windowMs) {
  const shared = await sharedTake(key, max, windowMs);
  if (shared === false) return null;
  if (shared !== null) return () => sharedRelease(key, shared);
  const hit = takeLocal(key, max, windowMs);
  if (hit === false) return null;
  return () => {
    const hits = local.get(key) || [];
    const index = hits.indexOf(hit);
    if (index >= 0) hits.splice(index, 1);
  };
}

module.exports = { take, takeLocal };
