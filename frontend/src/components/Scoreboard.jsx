import BallDot, { ballLabel } from './BallDot';

const EMPTY = { runs: 0, wickets: 0, overs: '0.0', runRate: 0, legalBalls: 0 };

// The match hero: batting side large, the other side small, and the over in progress.
export default function Scoreboard({ match, balls, compact }) {
  const full = compact ? 'hidden lg:block' : ''; // Phones show a short score on the other tabs.
  if (!match) return <div className="h-60 animate-pulse rounded-2xl bg-pitch/80" role="status"><span className="sr-only">Loading score</span></div>;

  const latest = balls[balls.length - 1];
  const current = latest?.innings === 2 ? 1 : 0;
  const teams = match.teams || [];
  const score = match.innings?.[current] || EMPTY;
  const other = match.innings?.[1 - current] || EMPTY;
  const thisOver = latest ? balls.filter(b => b.loop === latest.loop && b.innings === latest.innings && b.over === latest.over) : [];

  // Chase line for the second innings, using a 120-ball (20 over) innings.
  let chase = `Run rate ${score.runRate.toFixed(2)}`;
  if (current === 1) {
    const need = other.runs + 1 - score.runs;
    const left = Math.max(0, 120 - score.legalBalls);
    chase += need > 0 ? `. Needs ${need} from ${left} balls` : '. Target passed';
  }

  return (
    <section aria-label="Live score" className="rounded-2xl bg-pitch p-4 text-white sm:p-6">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-score text-2xl font-semibold">{teams[current]}</h2>
        <span className="text-sm text-white/75">Innings {current + 1}</span>
      </div>
      <p className="mt-1 flex items-baseline gap-3 font-score font-bold leading-none">
        <span className={`tabular-nums ${compact ? 'text-5xl lg:text-8xl' : 'text-7xl sm:text-8xl'}`}>{score.runs}<span className="text-rope">/{score.wickets}</span></span>
        <span className="text-2xl text-white/80">{score.overs} ov</span>
      </p>
      <p className="mt-2 text-sm font-medium text-rope">{chase}</p>
      <p className={`text-sm text-white/75 ${full}`}>
        {teams[1 - current]}: {current === 0 ? 'yet to bat' : `${other.runs}/${other.wickets} in ${other.overs} overs`}
      </p>

      <div className={`mt-4 border-t border-white/15 pt-3 ${full}`}>
        <p className="text-sm text-white/75">{latest ? `${latest.batter} facing ${latest.bowler}` : 'Waiting for the first ball'}</p>
        {latest && (
          <ol className="mt-2 flex gap-2 overflow-x-auto" aria-label={`Over ${latest.over + 1}`}>
            {thisOver.map(ball => <li key={ball.seq} aria-label={ballLabel(ball)}><BallDot ball={ball} onDark /></li>)}
          </ol>
        )}
      </div>

      {/* Screen readers hear one short line per ball instead of the whole card. */}
      <p className="sr-only" aria-live="polite">{teams[current]} {score.runs} for {score.wickets} after {score.overs} overs</p>
    </section>
  );
}
