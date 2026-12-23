// Answers common questions straight from the facts, for when the AI is unavailable.
const REFUSAL = "I can't answer that from this match's data.";

// Predictions, opinions and off-topic subjects are refused even when the AI is available.
function isOutOfScope(question) {
  return /\b(will|predict|weather|tomorrow|yesterday|odds|bet|best ever)\b/i.test(question);
}
const best = (list, key) => list.reduce((top, item) => (!top || item[key] > top[key] ? item : top), null);
const scoreLine = i => `${i.team} are ${i.runs}/${i.wickets} after ${i.overs} overs`;

function templateAnswer(question, facts) {
  const q = String(question).toLowerCase();
  if (isOutOfScope(q)) return REFUSAL;
  if (!facts.innings.length) return 'No balls have been bowled yet.';
  const batters = facts.innings.flatMap(i => i.batters);
  const bowlers = facts.innings.flatMap(i => i.bowlers);
  const current = facts.innings[facts.innings.length - 1];

  const player = [...batters, ...bowlers].find(p => q.includes(p.name.toLowerCase()));
  if (player) {
    const bat = batters.find(p => p.name === player.name), bowl = bowlers.find(p => p.name === player.name);
    return [bat && `${bat.name} has ${bat.runs} runs from ${bat.balls} balls.`,
      bowl && `${bowl.name} has ${bowl.wickets} wickets for ${bowl.runs} runs in ${bowl.overs} overs.`].filter(Boolean).join(' ');
  }
  if (/last wicket|who (is|got|was) out|dismiss/.test(q)) return facts.lastWicket ? `The last wicket was ${facts.lastWicket.batter}, bowled by ${facts.lastWicket.bowler}.` : 'No wicket has fallen yet.';
  if (/most wickets|top bowler|best bowler/.test(q)) { const b = best(bowlers, 'wickets'); return b.wickets ? `${b.name} has the most wickets: ${b.wickets}.` : 'No wicket has fallen yet.'; }
  if (/most sixes/.test(q)) { const b = best(batters, 'sixes'); return `${b.name} has the most sixes: ${b.sixes}.`; }
  if (/most fours/.test(q)) { const b = best(batters, 'fours'); return `${b.name} has the most fours: ${b.fours}.`; }
  if (/most runs|top scorer|top batter|highest scor/.test(q)) { const b = best(batters, 'runs'); return `${b.name} has the most runs: ${b.runs} from ${b.balls} balls.`; }
  if (/run ?rate/.test(q)) return `${current.team} are scoring at ${current.runRate} runs per over.`;
  if (/target|need|chase|require/.test(q)) return facts.chase ? `${facts.chase.team} need ${facts.chase.runsNeeded} from ${facts.chase.ballsLeft} balls. The target is ${facts.chase.target}.` : 'There is no target yet; the first innings is in progress.';
  if (/extras/.test(q)) return facts.innings.map(i => `${i.team} have received ${i.extras} extras.`).join(' ');
  if (/who.*(batting now|facing|on strike|bowling)|current (batter|bowler)/.test(q)) return `${facts.lastBall.batter} faced the last ball, bowled by ${facts.lastBall.bowler}.`;
  if (/score|how many runs|how is the match/.test(q)) return `${facts.innings.map(scoreLine).join('. ')}.`;
  return REFUSAL;
}
module.exports = { templateAnswer, isOutOfScope, REFUSAL };
