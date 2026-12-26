import { batterFigures, bowlerFigures } from './stats';

// Both batters on each ball, so a new batter shows before facing.
const batters = rows => [...new Set(rows.flatMap(b => [b.batter, b.nonStriker]).filter(Boolean))];
const bowlers = rows => [...new Set(rows.map(b => b.bowler))];

function howOut(rows, name) {
  const ball = rows.find(b => b.wicket && b.batter === name);
  if (!ball) return 'not out';
  if (ball.wicketType === 'bowled') return `b ${ball.bowler}`;
  if (ball.wicketType === 'lbw') return `lbw b ${ball.bowler}`;
  return `caught, b ${ball.bowler}`;
}

function Table({ caption, columns, rows, strong }) {
  return (
    <table className="mt-3 w-full table-fixed text-sm">
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="border-b border-line text-xs text-muted">
          {columns.map((column, i) => <th key={column} scope="col" className={i ? 'w-9 py-1 text-right font-medium' : 'py-1 text-left font-medium'}>{column}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, note, ...figures]) => (
          <tr key={name} className="border-b border-line/60 align-top">
            <th scope="row" className="py-1.5 pr-2 text-left font-semibold">{name}{note && <span className="block text-xs font-normal text-muted">{note}</span>}</th>
            {figures.map((figure, i) => <td key={i} className={`py-1.5 text-right tabular-nums ${i === strong ? 'font-bold' : ''}`}>{figure}</td>)}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Innings({ rows }) {
  const sum = field => rows.reduce((total, b) => total + (b[field] || 0), 0);
  const legal = rows.filter(b => b.legal).length;
  const team = rows[0].battingTeam;
  return (
    <div className="mt-4">
      <h3 className="flex items-baseline justify-between gap-2 font-score text-xl font-bold text-heading">
        <span>{team}</span>
        <span>{sum('runs')}/{rows.filter(b => b.wicket).length} <span className="text-sm font-medium text-muted">({Math.floor(legal / 6)}.{legal % 6} overs)</span></span>
      </h3>
      <Table strong={0} caption={`${team} batting`} columns={['Batter', 'R', 'B', '4s', '6s']}
        rows={batters(rows).map(name => { const f = batterFigures(rows, name); return [name, howOut(rows, name), f.runs, f.balls, f.fours, f.sixes]; })} />
      <p className="mt-1.5 text-xs text-muted">Extras {sum('runs') - sum('batRuns')}</p>
      <Table strong={2} caption={`Bowling against ${team}`} columns={['Bowler', 'O', 'R', 'W']}
        rows={bowlers(rows).map(name => { const f = bowlerFigures(rows, name); return [name, '', f.overs, f.runs, f.wickets]; })} />
    </div>
  );
}

// Every batter and bowler of the current match, closed until the fan opens it.
export default function Scorecard({ balls }) {
  const latest = balls[balls.length - 1];
  if (!latest) return null;
  const innings = [1, 2]
    .map(number => balls.filter(b => b.loop === latest.loop && b.innings === number))
    .filter(rows => rows.length);

  return (
    <details className="panel group">
      <summary className="flex min-h-[40px] cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
        <h2 className="panel-title">Full scorecard</h2>
        <span className="text-2xl leading-none text-accent group-open:rotate-45" aria-hidden="true">+</span>
      </summary>
      {innings.reverse().map(rows => <Innings key={rows[0].innings} rows={rows} />)}
    </details>
  );
}
