const { WebSocketServer } = require('ws');
const { Ball } = require('../db/models');
const { orderedReplay } = require('./replay');
const { withCommentary } = require('../services/commentary');
const bus = require('../services/bus');
const clients = new Map();
let wss;

function send(client, payload) {
  if (client.readyState === 1) client.send(JSON.stringify(payload));
}
// Sends saved balls after the client's last one, then any that arrived while reading.
async function catchUp(client) {
  client.replaying = true;
  try {
    let cursor = client.lastSeq;
    while (client.readyState === 1) { // Stop reading history if the fan has left.
      const batch = await Ball.find({ matchId: client.matchId, seq: { $gt: cursor } }).sort({ seq: 1 }).limit(500).lean();
      if (!batch.length) break;
      for (const ball of await withCommentary(client.matchId, batch)) {
        if (ball.seq > cursor) { send(client, { type: 'ball', ...ball }); cursor = ball.seq; }
      }
      if (batch.length < 500) break;
    }
    client.lastSeq = cursor;
    for (const ball of orderedReplay([], client.pending, cursor)) { send(client, ball); client.lastSeq = ball.seq; }
    client.pending = [];
    client.replaying = false;
  } catch (err) { client.close(1011, 'Replay failed'); }
}

function deliver({ kind, matchId, data }) {
  for (const client of clients.get(matchId) || []) {
    if (kind === 'chat') send(client, { type: 'chat', message: data });
    else if (kind === 'summary') send(client, { type: 'summary', summary: data });
    else if (client.replaying) client.pending.push(data);
    else if (data.seq > client.lastSeq + 1 && bus.enabled()) catchUp(client); // A ball from another instance is missing: read it from the database.
    else if (data.seq > client.lastSeq) { send(client, data); client.lastSeq = data.seq; }
  }
}
const broadcastBall = (matchId, ball) => bus.publish({ kind: 'ball', matchId, data: ball });
const broadcastChat = (matchId, message) => bus.publish({ kind: 'chat', matchId, data: message });
const broadcastSummary = (matchId, summary) => bus.publish({ kind: 'summary', matchId, data: summary });
function attachWebSocket(server) {
  bus.startBus(deliver);
  // While Redis is unreachable, read new balls from the database so no instance goes quiet.
  setInterval(() => {
    if (!bus.enabled() || bus.healthy()) return;
    for (const set of clients.values()) for (const client of set) if (!client.replaying) catchUp(client);
  }, 800).unref();
  wss = new WebSocketServer({ noServer: true, maxPayload: 4096 }); // Clients never send large frames.
  server.on('upgrade', (request, socket, head) => {
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname !== '/ws') return socket.destroy();
    wss.handleUpgrade(request, socket, head, ws => wss.emit('connection', ws, request));
  });
  wss.on('connection', (ws, request) => {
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
    if (bus.enabled()) send(client, { type: 'hello', instance: process.pid }); // Shows which instance answered.
    catchUp(client);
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
