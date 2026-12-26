const test = require('node:test');
const assert = require('node:assert/strict');
const { buildMatchScript } = require('../simulator/matchScript');
const base = process.env.TEST_BASE_URL;
const WebSocket = base ? require('ws') : null;
const skip = !base;
const adminEmail = process.env.ADMIN_EMAIL || 'admin@krikbuzz.test';
const adminPassword = process.env.ADMIN_PASSWORD || 'AdminPass123!';
const fanEmail = process.env.FAN_EMAIL || 'fan@krikbuzz.test';
const fanPassword = process.env.FAN_PASSWORD || 'FanPass123!';
async function request(path, options = {}) {
  return fetch(`${base}${path}`, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
}
async function login(email, password) {
  const response = await request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  assert.equal(response.status, 200);
  return (await response.json()).token;
}

test('live HTTP endpoint contract (requires TEST_BASE_URL and configured Atlas)', { skip }, async () => {
  let response = await request('/api/health');
  assert.deepEqual(await response.json(), { status: 'ok' });

  const uniqueEmail = `test-${Date.now()}@krikbuzz.test`;
  response = await request('/api/auth/signup', { method: 'POST', body: JSON.stringify({ email: uniqueEmail, password: 'TestPass123!', name: 'Contract Tester' }) });
  assert.equal(response.status, 201);
  const signup = await response.json();
  assert.equal(signup.user.role, 'fan');
  assert.ok(signup.token);

  const fanToken = await login(fanEmail, fanPassword);
  const adminToken = await login(adminEmail, adminPassword);
  response = await request('/api/matches'); assert.equal(response.status, 200);
  const matches = await response.json(); assert.ok(Array.isArray(matches));
  response = await request('/api/matches/demo/balls?since=0'); assert.equal(response.status, 200);
  assert.ok(Array.isArray((await response.json()).balls));
  response = await request('/api/matches/demo/leaderboard'); assert.equal(response.status, 200);
  assert.ok(Array.isArray((await response.json()).leaderboard));
  response = await request('/api/matches/demo/chat'); assert.equal(response.status, 200);
  assert.ok(Array.isArray((await response.json()).messages));
  response = await request('/api/matches/demo/ask', { method: 'POST', body: JSON.stringify({ question: 'What is the current score?' }) });
  assert.equal(response.status, 200); assert.equal(typeof (await response.json()).answer, 'string');

  response = await request('/api/matches/demo/chat', { method: 'POST', headers: { Authorization: `Bearer ${fanToken}` }, body: JSON.stringify({ text: 'Good cricket!' }) });
  assert.ok([201, 422, 429].includes(response.status));
  response = await request('/api/matches/demo/predictions', { method: 'POST', headers: { Authorization: `Bearer ${fanToken}` }, body: JSON.stringify({ innings: 1, over: -1, bucket: 'invalid' }) });
  assert.equal(response.status, 400);
  response = await request('/api/matches/demo/simulate', { method: 'POST', headers: { Authorization: `Bearer ${fanToken}` } });
  assert.equal(response.status, 403);
  response = await request('/api/matches/demo/simulate', { method: 'POST', headers: { Authorization: `Bearer ${adminToken}` } });
  assert.equal(response.status, 201);
});

test('live WebSocket sends ordered ball messages (requires TEST_BASE_URL)', { skip }, async () => {
  const wsBase = base.replace(/^http/, 'ws');
  const ws = new WebSocket(`${wsBase}/ws?matchId=demo&since=0`);
  const messages = [];
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('No ball replay received')), 10000);
    ws.on('message', raw => {
      const data = JSON.parse(raw);
      if (data.type === 'ball') { messages.push(data); if (messages.length >= 3) { clearTimeout(timeout); resolve(); } }
    });
    ws.on('error', reject);
  });
  ws.close();
  assert.ok(messages.every(m => m.type === 'ball'));
  assert.ok(messages.every((m, i) => i === 0 || m.seq > messages[i - 1].seq));
});

test('live errors, limits and locking (requires TEST_BASE_URL)', { skip }, async () => {
  const post = async (path, body, token) => (await request(path, { method: 'POST', body: typeof body === 'string' ? body : JSON.stringify(body), headers: token ? { Authorization: `Bearer ${token}` } : {} })).status;
  assert.equal(await post('/api/auth/login', { email: fanEmail, password: 12345678 }), 400);
  assert.equal(await post('/api/auth/login', '{broken'), 400);
  assert.equal(await post('/api/auth/login', { email: fanEmail, password: 'wrong-password' }), 401);
  assert.equal(await post('/api/auth/signup', { email: 'nope', password: 'TestPass123!', name: 'x' }), 400);
  assert.equal(await post('/api/matches/demo/chat', { text: 'hi' }), 401);
  assert.equal((await request('/api/matches/unknown/balls')).status, 404);
  assert.equal((await request('/api/nothing')).status, 404);

  // A new fan, so the limits start from zero.
  const signup = await request('/api/auth/signup', { method: 'POST', body: JSON.stringify({ email: `limits-${Date.now()}@krikbuzz.test`, password: 'TestPass123!', name: 'Limits' }) });
  const { token } = await signup.json();
  assert.equal(await post('/api/matches/demo/chat', { text: 'shit' }, token), 422);
  for (let i = 0; i < 4; i++) assert.equal(await post('/api/matches/demo/chat', { text: `ball ${i}` }, token), 201);
  assert.equal(await post('/api/matches/demo/chat', { text: 'one too many' }, token), 429);

  const { balls } = await (await request('/api/matches/demo/balls?since=0')).json();
  const last = balls[balls.length - 1];
  assert.equal(await post('/api/matches/demo/predictions', { innings: last.innings, over: last.over, bucket: '6-10' }, token), 409);
  if (last.over < 19 && last.ball < 4) {
    const next = { innings: last.innings, over: last.over + 1, bucket: '6-10' };
    assert.equal(await post('/api/matches/demo/predictions', next, token), 201);
    assert.equal(await post('/api/matches/demo/predictions', next, token), 409);
  }
});

test('live reconnect resumes after since with no gaps (requires TEST_BASE_URL)', { skip }, async () => {
  const { balls } = await (await request('/api/matches/demo/balls?since=0')).json();
  const since = balls[Math.max(0, balls.length - 5)].seq;
  const ws = new WebSocket(`${base.replace(/^http/, 'ws')}/ws?matchId=demo&since=${since}`);
  const seqs = [];
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error('Not enough balls')), 20000);
    ws.on('message', raw => {
      const data = JSON.parse(raw);
      if (data.type !== 'ball') return;
      assert.ok(data.commentary);
      seqs.push(data.seq);
      if (seqs.length >= 7) { clearTimeout(timeout); resolve(); } // Replay, then live.
    });
    ws.on('error', reject);
  });
  ws.close();
  assert.deepEqual(seqs, seqs.map((_, i) => since + 1 + i));
});

test('script is fixed-length for the 20-over target (pure local test)', () => {
  const script = buildMatchScript();
  assert.equal(script.filter(b => b.innings === 1 && b.legal).length, 120);
  assert.equal(script.filter(b => b.innings === 2 && b.legal).length, 120);
});

test('live roles: sign-up cannot make an admin, and simulate needs one (requires TEST_BASE_URL)', { skip }, async () => {
  const account = { email: `role-${Date.now()}@krikbuzz.test`, password: 'TestPass123!', name: 'Role Check', role: 'admin' };
  const first = await request('/api/auth/signup', { method: 'POST', body: JSON.stringify(account) });
  assert.equal(first.status, 201);
  const { token, user } = await first.json();
  assert.equal(user.role, 'fan');
  assert.equal((await request('/api/auth/signup', { method: 'POST', body: JSON.stringify(account) })).status, 409);
  const simulate = headers => request('/api/matches/demo/simulate', { method: 'POST', headers });
  assert.equal((await simulate()).status, 401);
  assert.equal((await simulate({ Authorization: 'Bearer not-a-token' })).status, 401);
  assert.equal((await simulate({ Authorization: `Bearer ${token}` })).status, 403);
});

test('live prediction is scored 10, 3 or 0 when its over ends (requires TEST_BASE_URL)', { skip, timeout: 90000 }, async () => {
  const signup = await request('/api/auth/signup', { method: 'POST', body: JSON.stringify({ email: `score-${Date.now()}@krikbuzz.test`, password: 'TestPass123!', name: 'Scorer' }) });
  const { token, user } = await signup.json();
  const admin = await login(adminEmail, adminPassword);
  const bowl = () => request('/api/matches/demo/simulate', { method: 'POST', headers: { Authorization: `Bearer ${admin}` } });
  const allBalls = async () => (await (await request('/api/matches/demo/balls?since=0')).json()).balls;

  // Predict the over after the current one, trying again if it starts first.
  let target;
  for (let attempt = 0; attempt < 30 && !target; attempt++) {
    const last = (await allBalls()).at(-1);
    if (last.over < 19) {
      const guess = { innings: last.innings, over: last.over + 1, bucket: '6-10' };
      const response = await request('/api/matches/demo/predictions', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify(guess) });
      if (response.status === 201) target = { ...guess, loop: last.loop };
    }
    if (!target) await bowl();
  }
  assert.ok(target, 'No over was open for predictions');

  const inOver = b => b.loop === target.loop && b.innings === target.innings && b.over === target.over;
  let over = [];
  for (let i = 0; i < 25 && over.filter(b => b.legal).length < 6; i++) {
    await bowl();
    over = (await allBalls()).filter(inOver);
  }
  assert.equal(over.filter(b => b.legal).length, 6);
  await new Promise(resolve => setTimeout(resolve, 1500));
  const runs = over.reduce((sum, b) => sum + b.runs, 0);
  const expected = runs >= 6 && runs <= 10 ? 10 : 3; // 6-10 is next to both other buckets.
  const { leaderboard } = await (await request('/api/matches/demo/leaderboard')).json();
  const row = leaderboard.find(r => r._id === user.id);
  if (row) assert.equal(row.points, expected); // Only the top 50 are listed.
});

test('live login: repeated wrong passwords are slowed, correct ones are not counted (requires TEST_BASE_URL)', { skip }, async () => {
  const login = (email, password) => request('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
  const account = { email: `guess-${Date.now()}@krikbuzz.test`, password: 'TestPass123!', name: 'Guess' };
  assert.equal((await request('/api/auth/signup', { method: 'POST', body: JSON.stringify(account) })).status, 201);
  for (let i = 0; i < 12; i++) assert.equal((await login(account.email, account.password)).status, 200);
  for (let i = 0; i < 10; i++) assert.equal((await login(account.email, 'wrong-password')).status, 401);
  const blocked = await login(account.email, 'wrong-password');
  assert.equal(blocked.status, 429);
  assert.ok(blocked.headers.get('retry-after'));
});
