export default function BallFeed({ balls, loading }) {
  return <section className="rounded-lg bg-white p-4 shadow-sm">
    <h2 className="mb-3 font-bold">Ball-by-ball</h2>
    {loading && !balls.length && <p className="text-sm text-gray-500">Loading deliveries…</p>}
    {!loading && !balls.length && <p className="text-sm text-gray-500">No deliveries yet.</p>}
    <ol className="space-y-2" aria-label="Ball feed">
      {[...balls].slice(-20).reverse().map(ball => <li key={`${ball.loop}-${ball.seq}`} className="border-b pb-2 text-sm">
        <div className="flex justify-between"><strong>Inn {ball.innings} · {ball.over + 1}.{ball.ball}</strong><span>{ball.wicket ? 'WICKET' : `${ball.runs} run${ball.runs === 1 ? '' : 's'}`}{ball.extraType ? ` · ${ball.extraType}` : ''}</span></div>
        <p className="text-gray-600">{ball.commentary || `${ball.batter} · ${ball.bowler}`}</p>
      </li>)}
    </ol>
  </section>;
}
