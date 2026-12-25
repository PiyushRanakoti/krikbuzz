// Run against a live server: node tests/ws-load.js [ws://host:port]
const WebSocket = require('ws');
const wsBase = process.argv[2] || 'ws://127.0.0.1:3000';
const httpBase = wsBase.replace(/^ws:/, 'http:').replace(/^wss:/, 'https:');
async function main() {
  // Join from the latest ball, so the test measures live delivery and not a replay of old history.
  const matches = await (await fetch(`${httpBase}/api/matches`)).json();
  const since = matches[0]?.latestSeq || 0;
  // How far the server's clock is ahead of this computer's, from the quickest of five requests.
  let offset = 0, best = Infinity;
  for (let i = 0; i < 5; i++) {
    const before = Date.now();
    const response = await fetch(`${httpBase}/api/time`);
    const after = Date.now();
    if (response.ok && after - before < best) { best = after - before; offset = (await response.json()).now - (before + after) / 2; }
  }
  const serverTimes = []; // From saving a ball to sending it, on the server's own clock.
  const startedAt = Date.now() + offset + 2000;
  const clients = Array.from({ length: 50 }, () => new WebSocket(`${wsBase}/ws?matchId=demo&since=${since}`));
  const seen = Array.from({ length: 50 }, () => new Set());
  const lastSeq = Array(50).fill(0), delays = [], duplicates = [], outOfOrder = [];
  let opened = 0, reconnected = 0;
  const instances = new Map(); // Clients per server instance, reported when Redis scaling is on.
  const listen = (ws, i) => {
    ws.on('message', raw => {
      const msg = JSON.parse(raw);
      if (msg.type === 'hello') instances.set(i, msg.instance);
      if (msg.type !== 'ball') return;
      if (seen[i].has(msg.seq)) duplicates.push({ client: i, seq: msg.seq });
      if (msg.seq <= lastSeq[i]) outOfOrder.push({ client: i, seq: msg.seq });
      seen[i].add(msg.seq);
      lastSeq[i] = Math.max(lastSeq[i], msg.seq);
      const age = Date.now() + offset - new Date(msg.createdAt).getTime();
      if (new Date(msg.createdAt).getTime() > startedAt && !(i < 10 && reconnected && !msg.sentAt)) { // Replayed frames have no sentAt.
        delays.push(age); // Replayed history is not latency.
        if (msg.sentAt) serverTimes.push(msg.sentAt - new Date(msg.createdAt).getTime());
      }
    });
  };
  clients.forEach((ws, i) => {
    ws.on('open', () => { opened++; });
    listen(ws, i);
  });
  // Ten fans lose their connection, then come back asking for what they missed.
  setTimeout(() => clients.slice(0, 10).forEach(ws => ws.terminate()), 6000);
  setTimeout(() => {
    for (let i = 0; i < 10; i++) {
      clients[i] = new WebSocket(`${wsBase}/ws?matchId=demo&since=${lastSeq[i] || since}`);
      clients[i].on('open', () => { reconnected++; });
      listen(clients[i], i);
    }
  }, 14000);
  setTimeout(async () => {
    let expected = [];
    try {
      const response = await fetch(`${httpBase}/api/matches/demo/balls?since=${since}`);
      if (response.ok) expected = (await response.json()).balls.filter(ball => Date.now() + offset - new Date(ball.createdAt).getTime() > 1000).map(ball => ball.seq); // The newest may still be in flight.
    } catch (err) { console.error('Could not fetch expected sequence list:', err.message); }
    const missed = seen.map((set, client) => ({ client, count: expected.filter(seq => !set.has(seq)).length }));
    const missedTotal = missed.reduce((sum, item) => sum + item.count, 0);
    const sorted = [...delays].sort((a, b) => a - b);
    const p95 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : null;
    console.log(JSON.stringify({
      clients: 50, opened, reconnected,
      clientsPerInstance: [...new Set(instances.values())].map(id => [...instances.values()].filter(v => v === id).length), expectedBalls: expected.length,
      minReceived: Math.min(...seen.map(set => set.size)), maxReceived: Math.max(...seen.map(set => set.size)),
      missedBallDeliveries: missedTotal, clientsWithMisses: missed.filter(item => item.count).length,
      duplicateFrames: duplicates.length, outOfOrderFrames: outOfOrder.length,
      averageDeliveryAgeMs: delays.length ? Math.round(delays.reduce((a, b) => a + b, 0) / delays.length) : null,
      p95DeliveryAgeMs: p95, maxDeliveryAgeMs: sorted.length ? sorted[sorted.length - 1] : null,
      clockOffsetMs: Math.round(offset), roundTripMs: Number.isFinite(best) ? best : null,
      serverProcessingMs: serverTimes.length ? Math.round(serverTimes.reduce((a, b) => a + b, 0) / serverTimes.length) : null,
      framesOlderThan1s: delays.filter(age => age > 1000).length
    }));
    clients.forEach(ws => ws.close());
    process.exit(opened === 50 && reconnected === 10 && missedTotal === 0 && duplicates.length === 0 && outOfOrder.length === 0 ? 0 : 1);
  }, 25000);
}
main().catch(err => { console.error('Load test failed:', err.message); process.exit(1); });
