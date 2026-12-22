import { useState } from 'react';
import { api } from '../api/client';
export default function Predictions({ target, user }) {
  const [bucket, setBucket] = useState('6-10'); const [message, setMessage] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setMessage('');
    try { await api(`/api/matches/demo/predictions`, { method: 'POST', body: JSON.stringify({ ...target, bucket }) }); setMessage('Prediction saved.'); }
    catch (err) { setMessage(err.message); } finally { setBusy(false); }
  }
  return <section className="rounded-lg bg-white p-4 shadow-sm">
    <h2 className="font-bold">Next-over prediction</h2>
    <p className="mb-3 text-xs text-gray-600">{target ? `Innings ${target.innings}, over ${target.over + 1}` : 'Waiting for the match state'}</p>
    {user ? <form onSubmit={submit} className="space-y-2">
      <label className="block text-sm">Runs in the over<select aria-label="Runs in the over" className="mt-1 w-full rounded border p-2" value={bucket} onChange={e => setBucket(e.target.value)}><option>0-5</option><option>6-10</option><option>11+</option></select></label>
      <button disabled={!target || busy} className="rounded bg-blue-700 px-3 py-2 text-sm text-white disabled:opacity-50">Submit prediction</button>
    </form> : <p className="text-sm text-gray-600">Log in to predict.</p>}
    {message && <p role="status" className="mt-2 text-sm">{message}</p>}
  </section>;
}
