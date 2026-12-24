import { byOver, inningsBalls } from './stats';

const LEFT = 26, RIGHT = 310, TOP = 18, BASE = 112;

// Line graph of runs scored in each over; a red point marks an over with a wicket.
export default function OverChart({ balls }) {
  const overs = byOver(inningsBalls(balls));
  if (!overs.length) return null;
  const top = Math.ceil(Math.max(12, ...overs.map(o => o.runs)) / 6) * 6;
  const x = over => LEFT + over * (RIGHT - LEFT) / 19;
  const y = runs => BASE - runs / top * (BASE - TOP);
  const points = overs.map(o => `${x(o.over)},${y(o.runs)}`).join(' ');
  const last = overs[overs.length - 1];
  const summary = overs.map(o => `over ${o.over + 1}: ${o.runs} runs${o.wickets ? `, ${o.wickets} wicket` : ''}`).join('; ');

  return (
    <section className="panel">
      <h2 className="panel-title">Runs per over</h2>
      <svg viewBox="0 0 320 130" className="mt-2 w-full text-accent" role="img" aria-label={summary}>
        {[0, top / 2, top].map(value => (
          <g key={value}>
            <line x1={LEFT} x2={RIGHT} y1={y(value)} y2={y(value)} className="stroke-line" />
            <text x={LEFT - 8} y={y(value) + 3} textAnchor="end" fontSize="10" className="fill-muted">{value}</text>
          </g>
        ))}
        {[1, 5, 10, 15, 20].map(n => <text key={n} x={x(n - 1)} y="126" textAnchor="middle" fontSize="10" className="fill-muted">{n}</text>)}
        {overs.length > 1 && <polygon points={`${x(overs[0].over)},${BASE} ${points} ${x(last.over)},${BASE}`} fill="currentColor" opacity="0.12" />}
        <polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {overs.map(o => (
          <circle key={o.over} cx={x(o.over)} cy={y(o.runs)} r={o.wickets ? 4 : 2.5} fill="currentColor" className={o.wickets ? 'text-leather' : ''}>
            <title>{`Over ${o.over + 1}: ${o.runs} runs${o.wickets ? `, ${o.wickets} wicket` : ''}`}</title>
          </circle>
        ))}
        <text x={x(last.over)} y={y(last.runs) - 8} textAnchor="middle" fontSize="11" fontWeight="700" className="fill-heading">{last.runs}</text>
      </svg>
      <p className="mt-1 text-xs text-muted">Red points are overs with a wicket.</p>
    </section>
  );
}
