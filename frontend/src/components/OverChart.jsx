import { byOver, inningsBalls } from './stats';

// Runs scored in each of the 20 overs; a red dot marks every wicket.
export default function OverChart({ balls }) {
  const overs = byOver(inningsBalls(balls));
  if (!overs.length) return null;
  const top = Math.max(12, ...overs.map(o => o.runs));
  const bySlot = new Map(overs.map(o => [o.over, o]));
  const summary = overs.map(o => `over ${o.over + 1}: ${o.runs} runs${o.wickets ? `, ${o.wickets} wicket` : ''}`).join('; ');

  return (
    <section className="panel">
      <h2 className="panel-title">Runs per over</h2>
      <div className="mt-3 flex h-28 items-end gap-[3px]" role="img" aria-label={summary}>
        {Array.from({ length: 20 }, (_, i) => {
          const over = bySlot.get(i);
          const current = i === overs[overs.length - 1].over;
          return (
            <div key={i} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={over ? `Over ${i + 1}: ${over.runs} runs` : `Over ${i + 1}`}>
              {over?.wickets > 0 && <span className="h-2 w-2 rounded-full bg-leather" />}
              <div className={`w-full rounded-t ${!over ? 'bg-mint' : current ? 'bg-lime' : 'bg-field'}`} style={{ height: over ? `${Math.max(4, (over.runs / top) * 80)}%` : '4%' }} />
            </div>
          );
        })}
      </div>
      <div className="mt-1 flex justify-between text-xs text-muted" aria-hidden="true"><span>1</span><span>6</span><span>11</span><span>16</span><span>20</span></div>
    </section>
  );
}
