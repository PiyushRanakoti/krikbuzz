import BallDot from './BallDot';
import { byOver, inningsBalls } from './stats';

// Commentary, newest first, grouped by over with each over's total.
export default function BallFeed({ balls, loading }) {
  const overs = byOver(inningsBalls(balls)).slice(-6).reverse();
  return (
    <section className="panel">
      <h2 className="panel-title mb-2">Commentary</h2>
      {loading && !balls.length && <p className="py-4 text-muted" role="status">Loading deliveries…</p>}
      {!loading && !balls.length && <p className="py-4 text-muted">No deliveries yet. The first ball will appear here.</p>}
      {overs.map(over => (
        <div key={over.over}>
          <h3 className="-mx-4 flex justify-between bg-mint px-4 py-1.5 text-sm font-semibold text-heading">
            <span>Over {over.over + 1}</span>
            <span>{over.runs} run{over.runs === 1 ? '' : 's'}{over.wickets ? `, ${over.wickets} wicket` : ''}</span>
          </h3>
          <ol className="divide-y divide-line">
            {[...over.balls].reverse().map(ball => (
              <li key={ball.seq} className="flex gap-3 py-3">
                <div className="flex w-10 shrink-0 flex-col items-center gap-1">
                  <BallDot ball={ball} />
                  <span className="text-xs tabular-nums text-muted">{ball.over}.{ball.ball}</span>
                </div>
                <div className="min-w-0">
                  <p className={`leading-snug ${ball.wicket ? 'font-semibold text-leather' : ball.batRuns >= 4 ? 'font-semibold' : ''}`}>{ball.commentary || `${ball.bowler} to ${ball.batter}`}</p>
                  <p className="mt-0.5 text-sm text-muted">{ball.bowler} to {ball.batter}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </section>
  );
}
