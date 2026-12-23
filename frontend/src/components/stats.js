// Figures worked out from the balls already on screen (current innings only).
export function inningsBalls(balls) {
  const latest = balls[balls.length - 1];
  return latest ? balls.filter(b => b.loop === latest.loop && b.innings === latest.innings) : [];
}

export function batterFigures(rows, name) {
  const faced = rows.filter(b => b.batter === name);
  return {
    name,
    runs: faced.reduce((sum, b) => sum + (b.batRuns || 0), 0),
    balls: faced.filter(b => b.extraType !== 'wide').length,
    fours: faced.filter(b => b.batRuns === 4).length,
    sixes: faced.filter(b => b.batRuns === 6).length
  };
}

export function bowlerFigures(rows, name) {
  const bowled = rows.filter(b => b.bowler === name);
  const legal = bowled.filter(b => b.legal).length;
  return {
    name,
    overs: `${Math.floor(legal / 6)}.${legal % 6}`,
    runs: bowled.reduce((sum, b) => sum + (b.extraType === 'bye' ? 0 : b.runs), 0),
    wickets: bowled.filter(b => b.wicket).length
  };
}

// One entry per over: its balls, total runs and wickets.
export function byOver(rows) {
  const overs = new Map();
  for (const ball of rows) {
    const over = overs.get(ball.over) || { over: ball.over, balls: [], runs: 0, wickets: 0 };
    over.balls.push(ball);
    over.runs += ball.runs;
    over.wickets += ball.wicket ? 1 : 0;
    overs.set(ball.over, over);
  }
  return [...overs.values()].sort((a, b) => a.over - b.over);
}

export const initials = name => String(name || '?').split(' ').map(word => word[0]).join('').slice(0, 2).toUpperCase();
