const { Ball, MatchState } = require('../db/models');
const { buildMatchFacts } = require('./score');
const { generate, onlyUsesFactNumbers } = require('./ai');

const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

// Three highlights computed from the stored balls. Used as they are if the AI is unavailable.
function buildSummary(balls, innings) {
  const rows = balls.filter(b => b.innings === innings);
  const facts = buildMatchFacts(rows).innings[0];
  const batter = [...facts.batters].sort((a, b) => b.runs - a.runs || a.balls - b.balls)[0];
  const bowler = [...facts.bowlers].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0];
  const overs = new Map();
  rows.forEach(b => overs.set(b.over, (overs.get(b.over) || 0) + b.runs));
  const [over, overRuns] = [...overs].sort((a, b) => b[1] - a[1])[0];

  let title = `${facts.team} ${facts.runs}/${facts.wickets} in ${facts.overs} overs`;
  if (innings === 2) {
    const first = buildMatchFacts(balls.filter(b => b.innings === 1)).innings[0];
    const margin = first.runs - facts.runs;
    if (margin > 0) title += `. ${first.team} won by ${margin} runs`;
  }
  return { title, highlights: [
    `${batter.name} top-scored with ${batter.runs} from ${batter.balls} balls (${plural(batter.fours, 'four')}, ${plural(batter.sixes, 'six', 'sixes')}).`,
    `${bowler.name} was the pick of the bowlers with ${plural(bowler.wickets, 'wicket')} for ${plural(bowler.runs, 'run')}.`,
    `The biggest over was over ${over + 1}, which went for ${overRuns} runs.`
  ] };
}

// The AI's wording of the highlights, or the computed ones if it is unavailable or changes a number.
async function wordHighlights(highlights) {
  try {
    const output = await generate(`Rewrite these three cricket highlights in a lively broadcast style. Keep every number and name exactly, add no new numbers or facts. Reply with a JSON array of 3 strings and nothing else: ${JSON.stringify(highlights)}`, null);
    if (!output) return highlights;
    const lines = JSON.parse(output.replace(/^```(?:json)?|```$/g, '').trim());
    // Each line may only use numbers from the highlight it rewrites.
    const safe = Array.isArray(lines) && lines.length === 3
      && lines.every((line, i) => typeof line === 'string' && onlyUsesFactNumbers(line, highlights[i]));
    return safe ? lines : highlights;
  } catch (err) {
    console.warn('AI summary not used:', err.message);
    return highlights;
  }
}

// Published once, after the wording is settled, so fans never see the text change.
async function publishSummary(matchId, loop, innings, broadcast) {
  const balls = await Ball.find({ matchId, loop }).sort({ seq: 1 }).lean();
  const computed = buildSummary(balls, innings);
  const summary = { id: `${loop}-${innings}`, loop, innings, ...computed, highlights: await wordHighlights(computed.highlights) };
  await MatchState.updateOne({ matchId }, { $set: { summary } });
  broadcast(matchId, summary);
}
module.exports = { buildSummary, publishSummary };
