const { WebSocketServer } = require('ws');
const { Ball } = require('../db/models');
const { orderedReplay } = require('./replay');
const { withCommentary } = require('../services/commentary');
const clients = new Map();
let wss;

function send(client, payload) {
  if (client.readyState === 1) client.send(JSON.stringify(payload));
}
function broadcastBall(matchId, ball) {
  for (const client of clients.get(matchId) || []) {
    if (client.replaying) client.pending.push(ball);
    else if (ball.seq > client.lastSeq) { send(client, ball); client.lastSeq = ball.seq; }
  }
}
function broadcastChat(matchId, message) {
  for (const client of clients.get(matchId) || []) send(client, { type: 'chat', message });
}
function broadcastSummary(matchId, summary) {
  for (const client of clients.get(matchId) || []) send(client, { type: 'summary', summary });
}
function attachWebSocket(server) {
  wss = new WebSocketServer({ noServer: true, maxPayload: 4096 }); // Clients never send large frames.
  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname !== '/ws') return socket.destroy();
    wss.handleUpgrade(request, socket, head, ws => wss.emit('connection', ws, request));
  });
  wss.on('connection', async (ws, request) => {
    const url = new URL(request.url, 'http://localhost');
    const matchId = url.searchParams.get('matchId') || 'demo';
    const rawSince = Number(url.searchParams.get('since') || 0);
    const since = Number.isFinite(rawSince) ? Math.max(0, Math.floor(rawSince)) : 0;
    const client = ws;
    if (matchId !== 'demo') return ws.close(1008, 'Match not found');
    // Listen before replaying, so a client that drops mid-replay is still cleaned up.
    ws.isAlive = true;
    ws.on('pong', () => { ws.isAlive = true; });
    ws.on('close', () => clients.get(matchId)?.delete(client));
    ws.on('error', () => clients.get(matchId)?.delete(client));
    client.matchId = matchId;
    client.lastSeq = since;
    client.pending = [];
    client.replaying = true;
    if (!clients.has(matchId)) clients.set(matchId, new Set());
    clients.get(matchId).add(client); // Subscribe before reading history to close the replay/live race.
    try {
      let cursor = since;
      while (ws.readyState === 1) { // Stop reading history if the fan has left.
        const batch = await Ball.find({ matchId, seq: { $gt: cursor } }).sort({ seq: 1 }).limit(500).lean();
        if (!batch.length) break;
        for (const ball of await withCommentary(matchId, batch)) {
          if (ball.seq > cursor) { send(client, { type: 'ball', ...ball }); cursor = ball.seq; }
        }
        if (batch.length < 500) break;
      }
      const ordered = orderedReplay([], client.pending, cursor);
      for (const ball of ordered) { send(client, ball); client.lastSeq = ball.seq; }
      client.pending = [];
      client.replaying = false;
    } catch (err) { ws.close(1011, 'Replay failed'); }
  });
  const heartbeat = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.isAlive === false) { ws.terminate(); continue; }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30000);
  heartbeat.unref?.();
  return wss;
}
module.exports = { attachWebSocket, broadcastBall, broadcastChat, broadcastSummary };
