const { Commentary } = require('../db/models');
const { SCRIPT_VERSION } = require('../simulator/matchScript');
const { generate } = require('./ai');

const cacheId = matchId => `${matchId}:v${SCRIPT_VERSION}`;
const BATCH = 20;
let busy = false;

// Template line, built only from this ball's data.
function fallbackCommentary(ball) {
  if (ball.wicket) return `WICKET! ${ball.batter} is out, and ${ball.bowler} strikes.`;
  if (ball.extraType === 'wide') return `Wide from ${ball.bowler}, one extra to ${ball.battingTeam}.`;
  if (ball.extraType === 'no-ball') return `No-ball from ${ball.bowler}; ${ball.battingTeam} collect ${ball.runs}.`;
  if (ball.extraType === 'bye') return `Past everyone for ${ball.runs} bye.`;
  if (ball.runs === 6) return `${ball.batter} launches ${ball.bowler} for six!`;
  if (ball.runs === 4) return `${ball.batter} finds the boundary for four.`;
  if (ball.runs === 0) return `Dot ball. ${ball.bowler} keeps ${ball.batter} quiet.`;
  return `${ball.batter} takes ${ball.runs} off ${ball.bowler}.`;
}

// Attach a line to each ball with a single database read. Never calls the AI.
async function withCommentary(matchId, balls) {
  if (!balls.length) return balls;
  const rows = await Commentary.find({ matchId: cacheId(matchId), scriptIndex: { $in: balls.map(b => b.scriptIndex) } }).lean();
  const byIndex = new Map(rows.map(r => [r.scriptIndex, r.text]));
  return balls.map(b => ({ ...b, commentary: byIndex.get(b.scriptIndex) || fallbackCommentary(b) }));
}

// Write lines for upcoming script balls, about 20 per request. Only AI text is saved,
// so a missing key or used-up quota is retried later instead of caching templates.
async function prepareCommentary(matchId, script, position) {
  if (busy) return;
  busy = true;
  try {
    const upcoming = Array.from({ length: BATCH * 2 }, (_, i) => (position + i) % script.length);
    const rows = await Commentary.find({ matchId: cacheId(matchId), scriptIndex: { $in: upcoming } }).lean();
    const known = new Set(rows.map(r => r.scriptIndex));
    const missing = upcoming.filter(i => !known.has(i)).slice(0, BATCH);
    if (!missing.length) return;
    const items = missing.map(i => {
      const { batter, bowler, runs, wicket, extraType } = script[i];
      return { batter, bowler, runs, wicket, extraType };
    });
    const output = await generate(`Write one short cricket commentary line for each item, using only that item's facts. Reply with a JSON array of exactly ${items.length} strings and nothing else. Items: ${JSON.stringify(items)}`, null);
    if (!output) return;
    const lines = JSON.parse(output.replace(/^```(?:json)?|```$/g, '').trim());
    if (!Array.isArray(lines) || lines.length !== missing.length || !lines.every(l => typeof l === 'string')) return;
    await Commentary.bulkWrite(missing.map((scriptIndex, i) => ({ updateOne: {
      filter: { matchId: cacheId(matchId), scriptIndex }, update: { $setOnInsert: { text: lines[i] } }, upsert: true } })));
  } finally { busy = false; }
}
module.exports = { fallbackCommentary, withCommentary, prepareCommentary };
