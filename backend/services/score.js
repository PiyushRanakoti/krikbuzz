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

function buildMatchFacts(balls, state) {
  const score1 = summarizeBalls(balls, 1);
  const score2 = summarizeBalls(balls, 2);
  const batters = new Map();
  const bowlers = new Map();
  for (const ball of balls) {
    const batter = batters.get(ball.batter) || { name: ball.batter, runs: 0, fours: 0, sixes: 0 };
    batter.runs += ball.batRuns || 0;
    if (ball.batRuns === 4) batter.fours++;
    if (ball.batRuns === 6) batter.sixes++;
    batters.set(ball.batter, batter);
    const bowler = bowlers.get(ball.bowler) || { name: ball.bowler, wickets: 0 };
    if (ball.wicket) bowler.wickets++;
    bowlers.set(ball.bowler, bowler);
  }
  const latest = balls[balls.length - 1];
  return {
    summary: `Delhi Falcons ${score1.runs}/${score1.wickets} in ${score1.overs} overs; Mumbai Mariners ${score2.runs}/${score2.wickets} in ${score2.overs} overs; latest sequence ${state?.seq || 0}`,
    score1, score2,
    topBatters: [...batters.values()].sort((a, b) => b.runs - a.runs).slice(0, 5),
    topBowlers: [...bowlers.values()].sort((a, b) => b.wickets - a.wickets).slice(0, 5),
    latestBall: latest ? { seq: latest.seq, innings: latest.innings, over: latest.over, batter: latest.batter, bowler: latest.bowler, runs: latest.runs, wicket: latest.wicket } : null,
    loop: state?.loop || 1
  };
}

function scorePrediction(predicted, actual) {
  const order = ['0-5', '6-10', '11+'];
  const distance = Math.abs(order.indexOf(predicted) - order.indexOf(actual));
  return distance === 0 ? 10 : distance === 1 ? 3 : 0;
}
module.exports = { summarizeBalls, bucketFor, scorePrediction, buildMatchFacts };
