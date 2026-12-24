import { useState } from 'react';
import { api } from '../api/client';

const BUCKETS = [['0-5', 'Tight'], ['6-10', 'Steady'], ['11+', 'Big over']];

export default function Predictions({ target, user, onLogin }) {
  const [bucket, setBucket] = useState('6-10');
  const [result, setResult] = useState(null); // { key, text, ok }
  const [busy, setBusy] = useState(false);
  const key = target ? `${user?.id}-${target.innings}-${target.over}` : '';
  const shown = result?.key === key ? result : null; // Old messages vanish when the over changes.

  async function submit(e) {
    e.preventDefault(); setBusy(true); setResult(null);
    try {
      await api('/api/matches/demo/predictions', { method: 'POST', body: JSON.stringify({ ...target, bucket }) });
      setResult({ key, ok: true, text: `Saved: ${bucket} runs.` });
    } catch (err) { setResult({ key, ok: false, text: err.message }); }
    finally { setBusy(false); }
  }

  return (
    <section className="panel">
      <h2 className="panel-title">Predict the next over</h2>
      <p className="mb-3 mt-1 text-muted">{target ? `Innings ${target.innings}, over ${target.over + 1}. Exact is 10 points, one bucket off is 3.` : 'Waiting for the match to start.'}</p>
      {!user && <button type="button" className="btn w-full" onClick={onLogin}>Log in to predict</button>}
      {user?.role === 'admin' && <p className="text-muted">Predictions are for fan accounts.</p>}
      {user?.role === 'fan' && (
        <form onSubmit={submit}>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Runs in the over</legend>
            <div className="grid grid-cols-3 gap-2">
              {BUCKETS.map(([value, mood]) => (
                <label key={value} className="cursor-pointer">
                  <input type="radio" name="bucket" value={value} checked={bucket === value} onChange={() => setBucket(value)} className="peer sr-only" />
                  <span className="flex h-20 flex-col items-center justify-center rounded-2xl bg-mint text-heading ring-1 ring-line peer-checked:bg-pitch peer-checked:text-white peer-focus-visible:ring-4 peer-focus-visible:ring-lime">
                    <span className="font-score text-3xl font-bold leading-none">{value}</span>
                    <span className="text-xs opacity-75">{mood}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          <button disabled={!target || busy || shown?.ok} className="btn mt-3 w-full">{busy ? 'Saving…' : 'Lock in prediction'}</button>
        </form>
      )}
      {shown && <p role={shown.ok ? 'status' : 'alert'} className={`mt-2 font-medium ${shown.ok ? 'text-accent' : 'text-leather'}`}>{shown.text}</p>}
    </section>
  );
}
