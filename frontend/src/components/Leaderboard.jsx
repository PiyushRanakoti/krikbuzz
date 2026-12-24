export default function Leaderboard({ rows, user, loading }) {
  return (
    <section className="panel">
      <h2 className="panel-title mb-2">Leaderboard</h2>
      {!rows.length ? <p className="py-2 text-muted">{loading ? 'Loading leaderboard…' : 'No predictions yet. Be the first on the board.'}</p> : (
        <ol>
          {rows.map((row, i) => (
            <li key={row._id} className={`flex items-center gap-3 rounded-lg px-2 py-2 ${row._id === user?.id ? 'bg-rope/40 font-semibold' : ''}`}>
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full font-score text-lg font-bold ${['bg-amber-300 text-slate-900', 'bg-slate-200 text-slate-900', 'bg-orange-300 text-slate-900'][i] || 'text-muted'}`}>{i + 1}</span>
              <span className="min-w-0 flex-1 truncate">{row.name}{row._id === user?.id ? ' (you)' : ''}</span>
              <span className="font-score text-xl font-bold tabular-nums">{row.points} pts</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
