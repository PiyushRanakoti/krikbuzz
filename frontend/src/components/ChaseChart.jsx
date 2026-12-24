const LEFT = 26, RIGHT = 312, TOP = 8, BASE = 96;

// Runs in the chase, ball by ball, against the steady pace that reaches the target in 20 overs.
export default function ChaseChart({ rows, score, target, ballsLeft }) {
  const x = balls => LEFT + Math.min(120, balls) / 120 * (RIGHT - LEFT);
  const y = runs => BASE - Math.min(target, runs) / target * (BASE - TOP);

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

  return (
    <>
      <svg viewBox="0 0 320 112" className="mt-1 w-full text-rope" role="img" aria-label={`${score.runs} of ${target} runs scored, ${ballsLeft} balls left`}>
        {[0, target].map(value => (
          <g key={value}>
            <line x1={LEFT} x2={RIGHT} y1={y(value)} y2={y(value)} stroke="#fff" strokeOpacity="0.2" />
            <text x={LEFT - 6} y={y(value) + 3} textAnchor="end" fontSize="10" fill="#fff" fillOpacity="0.65">{value}</text>
          </g>
        ))}
        {[5, 10, 15, 20].map(over => <text key={over} x={x(over * 6)} y="109" textAnchor="middle" fontSize="10" fill="#fff" fillOpacity="0.65">{over}</text>)}
        <line x1={x(0)} y1={y(0)} x2={x(120)} y2={y(target)} stroke="#fff" strokeOpacity="0.55" strokeDasharray="4 4" />
        <polyline points={path.join(' ')} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" strokeLinecap="round" />
        {wickets.map(w => <circle key={w.seq} cx={w.x} cy={w.y} r="3.5" fill="#ff6b5e" />)}
        <circle cx={x(score.legalBalls)} cy={y(score.runs)} r="4.5" fill="currentColor" stroke="#fff" strokeWidth="1.5" />
      </svg>
      <p className="flex justify-between gap-2 text-xs text-white/65"><span>Solid: runs. Dashed: pace needed.</span><span>Red: wicket</span></p>
    </>
  );
}
