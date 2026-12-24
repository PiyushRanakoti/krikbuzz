import BallDot, { ballLabel } from './BallDot';
import Reactions from './Reactions';
import { batterFigures, bowlerFigures, inningsBalls, initials, liveScore, teamColour } from './stats';

const EMPTY = { runs: 0, wickets: 0, overs: '0.0', runRate: 0, legalBalls: 0 };

function Stat({ label, value }) {
  return <div><dt className="text-xs text-white/60">{label}</dt><dd className="font-score text-2xl font-bold tabular-nums">{value}</dd></div>;
}

// The key changes with the value, which restarts the roll-in animation.
function Roll({ value }) {
  return <span className="inline-block overflow-hidden align-bottom"><span key={value} className="roll inline-block">{value}</span></span>;
}

// The match hero. On phones it shrinks (compact) while another tab is open.
export default function Scoreboard({ match, balls, compact }) {
  if (!match) return <div className="mx-auto h-64 max-w-6xl animate-pulse px-4" role="status"><div className="h-20 w-48 rounded-2xl bg-white/10" /><span className="sr-only">Loading score</span></div>;

  const rows = inningsBalls(balls);
  const latest = rows[rows.length - 1];
  const current = latest?.innings === 2 ? 1 : 0;
  const teams = match.teams || [];
  // Totals come from the balls on screen; the server's figures are the fallback.
  const total = n => (latest && liveScore(balls, latest.loop, n + 1)) || match.innings?.[n] || EMPTY;
  const score = total(current);
  const other = total(1 - current);
  const colour = teamColour(teams[current]);
  const target = other.runs + 1;
  const thisOver = latest ? rows.filter(b => b.over === latest.over) : [];
  const ballsLeft = Math.max(0, 120 - score.legalBalls);
  const need = other.runs + 1 - score.runs;
  const full = compact ? 'hidden lg:block' : '';

  const crease = latest ? [latest.batter, latest.nonStriker].filter(Boolean).filter(n => !(latest.wicket && n === latest.batter)) : [];
  const bowler = latest ? bowlerFigures(rows, latest.bowler) : null;

  return (
    <section aria-label="Live score" className="mx-auto grid max-w-6xl gap-x-10 px-4 lg:grid-cols-2">
      <div>
        <div className="flex items-center gap-3">
          <span aria-hidden="true" style={{ background: colour }} className="grid h-12 w-12 place-items-center rounded-full font-score text-xl font-bold text-pitch ring-4 ring-white/15">{initials(teams[current])}</span>
          <div>
            <h2 style={{ background: colour }} className="strip font-score text-2xl font-bold uppercase leading-none text-pitch">{teams[current]}</h2>
            <p className="text-sm text-white/60">vs {teams[1 - current]}, innings {current + 1}</p>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap items-end gap-x-3">
          <p className={`font-score font-bold leading-[0.95] tabular-nums ${compact ? 'text-6xl lg:text-[7.5rem]' : 'text-[6.5rem] sm:text-[7.5rem]'}`}>
            <Roll value={score.runs} /><span className="text-rope">/</span><Roll value={score.wickets} />
          </p>
          <p className="pb-2 font-score text-2xl text-white/70">{score.overs} overs</p>
        </div>

        <dl className={`mt-2 flex gap-8 ${full}`}>
          <div className="flex gap-8">
            <Stat label="Run rate" value={score.runRate.toFixed(2)} />
            {current === 0
              ? <Stat label="Projected" value={score.legalBalls ? Math.round(score.runRate * 20) : '–'} />
              : <><Stat label="Required rate" value={need > 0 && ballsLeft ? (need * 6 / ballsLeft).toFixed(2) : '–'} /><Stat label={`${teams[0]}`} value={`${other.runs}/${other.wickets}`} /></>}
          </div>
        </dl>
        {current === 1 && (
          <div className="mt-3">
            <p className="font-semibold text-rope">{need > 0 ? `${need} needed from ${ballsLeft} balls` : 'Target passed'}</p>
            {/* Momentum: runs scored against the target, with a marker showing how much of the innings has gone. */}
            <div className="relative mt-1.5 h-3 rounded-full bg-white/15" role="img" aria-label={`${score.runs} of ${target} runs scored, ${ballsLeft} balls left`}>
              <div className="chase h-full rounded-full" style={{ width: `${Math.min(100, score.runs / target * 100)}%` }} />
              <span className="absolute -top-1 h-5 w-1 rounded bg-white transition-all duration-500" style={{ left: `${score.legalBalls / 120 * 99}%` }} />
            </div>
            <p className="mt-1 flex justify-between text-xs text-white/60"><span>Runs {score.runs} of {target}</span><span>White line: balls used</span></p>
          </div>
        )}
      </div>

      <div className={`mt-4 lg:mt-0 ${full}`}>
        {latest ? (
          <div className="rounded-2xl bg-white/[0.07] p-3 text-sm ring-1 ring-white/10">
            <table className="w-full tabular-nums">
              <thead className="text-xs text-white/60"><tr><th className="pb-1 text-left font-medium">Batting</th><th className="w-10 text-right font-medium">R</th><th className="w-10 text-right font-medium">B</th><th className="w-8 text-right font-medium">4s</th><th className="w-8 text-right font-medium">6s</th></tr></thead>
              <tbody>
                {crease.map(name => { const f = batterFigures(rows, name); return (
                  <tr key={name}><th scope="row" className="py-1 text-left text-base font-semibold">{name}</th><td className="text-right font-score text-xl font-bold text-rope">{f.runs}</td><td className="text-right text-white/70">{f.balls}</td><td className="text-right text-white/70">{f.fours}</td><td className="text-right text-white/70">{f.sixes}</td></tr>
                ); })}
                {latest.wicket && <tr><td colSpan="5" className="py-1 text-white/60">New batter coming in</td></tr>}
              </tbody>
            </table>
            <p className="mt-2 flex justify-between gap-2 border-t border-white/10 pt-2">
              <span><span className="text-white/60">Bowling </span><span className="font-semibold">{bowler.name}</span></span>
              <span className="font-score text-lg font-bold">{bowler.wickets}/{bowler.runs} <span className="font-semibold text-white/60">({bowler.overs})</span></span>
            </p>
          </div>
        ) : <p className="text-white/70">Waiting for the first ball.</p>}

        {latest && (
          <div className="mt-3 flex items-center gap-3">
            <p className="shrink-0 text-sm text-white/60">Over {latest.over + 1}</p>
            <ol className="flex gap-2 overflow-x-auto overflow-y-hidden py-0.5" aria-label={`Balls in over ${latest.over + 1}`}>
              {thisOver.map(ball => <li key={ball.seq} className="pop" aria-label={ballLabel(ball)}><BallDot ball={ball} onDark /></li>)}
            </ol>
          </div>
        )}
        <Reactions />
      </div>

      {/* Screen readers hear one short line per ball instead of the whole board. */}
      <p className="sr-only" aria-live="polite">{teams[current]} {score.runs} for {score.wickets} after {score.overs} overs</p>
    </section>
  );
}
