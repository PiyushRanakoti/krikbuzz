import { teamColour } from './stats';

const LEFT = 26, RIGHT = 312, TOP = 8, BASE = 96;

// Runs ball by ball, one coloured line for each innings.
export default function RunsChart({ innings }) {
  const top = Math.ceil(Math.max(100, ...innings.map(i => i.score.runs)) / 50) * 50;
  const x = balls => LEFT + Math.min(120, balls) / 120 * (RIGHT - LEFT);
  const y = runs => BASE - runs / top * (BASE - TOP);

  const lines = innings.filter(i => i.rows.length).map(({ team, rows, score }) => {
    // If the oldest balls are not loaded, the line starts from the score at the first one we have.
    let runs = score.runs - rows.reduce((sum, b) => sum + b.runs, 0);
    let balls = score.legalBalls - rows.filter(b => b.legal).length;
    const path = [`${x(balls)},${y(runs)}`];
    const wickets = [];
    for (const ball of rows) {
      runs += ball.runs;
      balls += ball.legal ? 1 : 0;
      path.push(`${x(balls)},${y(runs)}`);
      if (ball.wicket) wickets.push({ seq: ball.seq, x: x(balls), y: y(runs) });
    }
    return { team, score, colour: teamColour(team), path: path.join(' '), wickets, end: { x: x(balls), y: y(runs) } };
  });
  const summary = lines.map(l => `${l.team} ${l.score.runs} for ${l.score.wickets} after ${l.score.overs} overs`).join(', ');

  return (
    <div className="mt-2">
      <svg viewBox="0 0 320 112" className="w-full" role="img" aria-label={`Runs by innings: ${summary}`}>
        {[0, top / 2, top].map(value => (
          <g key={value}>
            <line x1={LEFT} x2={RIGHT} y1={y(value)} y2={y(value)} stroke="#fff" strokeOpacity="0.18" />
            <text x={LEFT - 6} y={y(value) + 3} textAnchor="end" fontSize="10" fill="#fff" fillOpacity="0.65">{value}</text>
          </g>
        ))}
        {[5, 10, 15, 20].map(over => <text key={over} x={x(over * 6)} y="109" textAnchor="middle" fontSize="10" fill="#fff" fillOpacity="0.65">{over}</text>)}
        {lines.map(line => (
          <g key={line.team} stroke={line.colour}>
            <polyline points={line.path} fill="none" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
            {line.wickets.map(w => <circle key={w.seq} cx={w.x} cy={w.y} r="3" fill="#07402c" strokeWidth="2" />)}
            <circle cx={line.end.x} cy={line.end.y} r="4" fill={line.colour} stroke="#fff" strokeWidth="1.5" />
          </g>
        ))}
      </svg>
      <p className="flex flex-wrap gap-x-4 text-xs text-white/75">
        {lines.map(line => <span key={line.team} className="flex items-center gap-1.5"><span aria-hidden="true" className="h-1 w-4 rounded" style={{ background: line.colour }} />{line.team}</span>)}
        <span className="ml-auto">Hollow dot: wicket</span>
      </p>
    </div>
  );
}
