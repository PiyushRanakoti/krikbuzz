export default function Scoreboard({ match }) {
  const innings = match?.innings || [];
  return <section className="rounded-lg bg-white p-4 shadow-sm" aria-live="polite" aria-atomic="true">
    <div className="mb-2 flex items-center justify-between"><h2 className="font-bold">Live score</h2><span className="text-xs font-semibold text-red-700">● LIVE</span></div>
    <div className="grid grid-cols-2 gap-3">
      {['Delhi Falcons', 'Mumbai Mariners'].map((team, i) => <div key={team} className="rounded bg-gray-50 p-3">
        <div className="text-sm font-semibold">{team}</div><div className="mt-1 text-2xl font-bold">{innings[i]?.runs ?? 0}/{innings[i]?.wickets ?? 0}</div>
        <div className="text-xs text-gray-600">{innings[i]?.overs ?? '0.0'} overs · RR {innings[i]?.runRate ?? '0.00'}</div>
      </div>)}
    </div>
    <p className="mt-3 text-xs text-gray-500">Loop {match?.loop || 1} · Delivery #{match?.latestSeq || 0}</p>
  </section>;
}
