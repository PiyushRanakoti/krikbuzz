import BallDot from './BallDot';

export default function BallFeed({ balls, loading }) {
  return (
    <section className="panel">
      <h2 className="panel-title mb-2">Ball by ball</h2>
      {loading && !balls.length && <p className="py-4 text-muted" role="status">Loading deliveries…</p>}
      {!loading && !balls.length && <p className="py-4 text-muted">No deliveries yet. The first ball will appear here.</p>}
      <ol className="divide-y divide-line" aria-label="Ball feed">
        {balls.slice(-30).reverse().map(ball => (
          <li key={ball.seq} className="flex gap-3 py-3">
            <BallDot ball={ball} />
            <div className="min-w-0">
              <p className="font-semibold">
                <span className="tabular-nums">{ball.over}.{ball.ball}</span>
                <span className="ml-2 font-normal text-muted">{ball.bowler} to {ball.batter}</span>
              </p>
              {ball.commentary && <p className="text-[15px] leading-snug">{ball.commentary}</p>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
