function summarizeBalls(balls, innings) {
  const rows = balls.filter(b => b.innings === innings);
  const runs = rows.reduce((sum, b) => sum + (b.runs || 0), 0);
  const wickets = rows.reduce((sum, b) => sum + (b.wicket ? 1 : 0), 0);
  const legalBalls = rows.reduce((sum, b) => sum + (b.legal ? 1 : 0), 0);
  const overs = `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
  const runRate = legalBalls ? Number((runs / (legalBalls / 6)).toFixed(2)) : 0;
  return { innings, runs, wickets, legalBalls, overs, runRate };
}
function bucketFor(runs) { return runs <= 5 ? '0-5' : runs <= 10 ? '6-10' : '11+'; }

// Batting and bowling figures for one innings.
function playerFigures(rows) {
  const batters = new Map(), bowlers = new Map();
  for (const ball of rows) {
    const bat = batters.get(ball.batter) || { name: ball.batter, team: ball.battingTeam, runs: 0, balls: 0, fours: 0, sixes: 0 };
    bat.runs += ball.batRuns || 0;
    if (ball.extraType !== 'wide') bat.balls++;
    if (ball.batRuns === 4) bat.fours++;
    if (ball.batRuns === 6) bat.sixes++;
    batters.set(ball.batter, bat);
    const bowl = bowlers.get(ball.bowler) || { name: ball.bowler, team: ball.bowlingTeam, wickets: 0, runs: 0, balls: 0 };
    bowl.runs += ball.extraType === 'bye' ? 0 : ball.runs || 0; // Byes are not charged to the bowler.
    if (ball.legal) bowl.balls++;
    if (ball.wicket) bowl.wickets++;
    bowlers.set(ball.bowler, bowl);
  }
  return { batters: [...batters.values()], bowlers: [...bowlers.values()].map(({ balls, ...b }) => ({ ...b, overs: `${Math.floor(balls / 6)}.${balls % 6}` })) };
}

// Everything "Ask the match" may say, computed here so the AI never does arithmetic.
function buildMatchFacts(balls) {
  const latest = balls[balls.length - 1];
  const innings = [1, 2].map(n => {
    const rows = balls.filter(b => b.innings === n);
    if (!rows.length) return null;
    const { legalBalls, ...score } = summarizeBalls(balls, n);
    return { ...score, team: rows[0].battingTeam, ballsLeft: 120 - legalBalls,
      extras: rows.reduce((sum, b) => sum + (b.extras || 0), 0), ...playerFigures(rows) };
  }).filter(Boolean);
  const [first, second] = innings;
  const wicket = [...balls].reverse().find(b => b.wicket);
  return {
    innings,
    chase: second ? { team: second.team, target: first.runs + 1, runsNeeded: Math.max(0, first.runs + 1 - second.runs), ballsLeft: second.ballsLeft } : null,
    lastWicket: wicket ? { batter: wicket.batter, bowler: wicket.bowler } : null,
    lastBall: latest ? { batter: latest.batter, nonStriker: latest.nonStriker, bowler: latest.bowler, runs: latest.runs, wicket: latest.wicket } : null
  };
}

function scorePrediction(predicted, actual) {
  const order = ['0-5', '6-10', '11+'];
  const distance = Math.abs(order.indexOf(predicted) - order.indexOf(actual));
  return distance === 0 ? 10 : distance === 1 ? 3 : 0;
}
module.exports = { summarizeBalls, bucketFor, scorePrediction, buildMatchFacts };
