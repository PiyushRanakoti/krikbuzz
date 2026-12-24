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

// Score worked out from the balls themselves, so it changes in the same instant as the ball arrives.
// Returns null unless we hold the innings from its first delivery; the server's total is used then.
export function liveScore(balls, loop, innings) {
  const rows = balls.filter(b => b.loop === loop && b.innings === innings);
  if (!rows.length || rows[0].over !== 0 || rows[0].ball !== 1) return null;
  const runs = rows.reduce((sum, b) => sum + b.runs, 0);
  const legalBalls = rows.filter(b => b.legal).length;
  return {
    runs, legalBalls,
    wickets: rows.filter(b => b.wicket).length,
    overs: `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`,
    runRate: legalBalls ? runs * 6 / legalBalls : 0
  };
}

export const teamColour = name => (/australia/i.test(name) ? '#ffc933' : '#4fd8ff');
