// Run against a live server: node tests/ws-load.js [ws://host:port]
const WebSocket = require('ws');
const wsBase = process.argv[2] || 'ws://127.0.0.1:3000';
const httpBase = wsBase.replace(/^ws:/, 'http:').replace(/^wss:/, 'https:');
async function main() {
  // Join from the latest ball, so the test measures live delivery and not a replay of old history.
  const matches = await (await fetch(`${httpBase}/api/matches`)).json();
  const since = matches[0]?.latestSeq || 0;
  const startedAt = Date.now() + 2000;
  const clients = Array.from({ length: 50 }, () => new WebSocket(`${wsBase}/ws?matchId=demo&since=${since}`));
  const seen = Array.from({ length: 50 }, () => new Set());
  const lastSeq = Array(50).fill(0), delays = [], duplicates = [], outOfOrder = [];
  let opened = 0;
  clients.forEach((ws, i) => {
    ws.on('open', () => { opened++; });
    ws.on('message', raw => {
      const msg = JSON.parse(raw);
      if (msg.type !== 'ball') return;
      if (seen[i].has(msg.seq)) duplicates.push({ client: i, seq: msg.seq });
      if (msg.seq <= lastSeq[i]) outOfOrder.push({ client: i, seq: msg.seq });
      seen[i].add(msg.seq);
      lastSeq[i] = Math.max(lastSeq[i], msg.seq);
      const age = Date.now() - new Date(msg.createdAt).getTime();
      if (new Date(msg.createdAt).getTime() > startedAt) delays.push(age); // Replayed history is not latency.
    });
  });
  setTimeout(async () => {
    let expected = [];
    try {
      const response = await fetch(`${httpBase}/api/matches/demo/balls?since=${since}`);
      if (response.ok) expected = (await response.json()).balls.filter(ball => Date.now() - new Date(ball.createdAt).getTime() > 1000).map(ball => ball.seq); // The newest may still be in flight.
    } catch (err) { console.error('Could not fetch expected sequence list:', err.message); }
    const missed = seen.map((set, client) => ({ client, count: expected.filter(seq => !set.has(seq)).length }));
    const missedTotal = missed.reduce((sum, item) => sum + item.count, 0);
    const sorted = [...delays].sort((a, b) => a - b);
    const p95 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : null;
    console.log(JSON.stringify({
      clients: 50, opened, expectedBalls: expected.length,
      minReceived: Math.min(...seen.map(set => set.size)), maxReceived: Math.max(...seen.map(set => set.size)),
      missedBallDeliveries: missedTotal, clientsWithMisses: missed.filter(item => item.count).length,
      duplicateFrames: duplicates.length, outOfOrderFrames: outOfOrder.length,
      averageDeliveryAgeMs: delays.length ? Math.round(delays.reduce((a, b) => a + b, 0) / delays.length) : null,
      p95DeliveryAgeMs: p95, maxDeliveryAgeMs: sorted.length ? sorted[sorted.length - 1] : null,
      framesOlderThan1s: delays.filter(age => age > 1000).length
    }));
    clients.forEach(ws => ws.close());
    process.exit(opened === 50 && missedTotal === 0 && duplicates.length === 0 && outOfOrder.length === 0 ? 0 : 1);
  }, 15000);
}
main().catch(err => { console.error('Load test failed:', err.message); process.exit(1); });
