export default function Leaderboard({ rows }) {
  return <section className="rounded-lg bg-white p-4 shadow-sm">
    <h2 className="mb-3 font-bold">Leaderboard</h2>
    {!rows.length ? <p className="text-sm text-gray-500">No scored predictions yet.</p> : <ol className="space-y-2">{rows.map((row, i) => <li key={row._id} className="flex justify-between text-sm"><span>{i + 1}. {row.name}</span><strong>{row.points} pts</strong></li>)}</ol>}
  </section>;
}
