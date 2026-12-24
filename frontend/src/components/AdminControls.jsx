import { useState } from 'react';
import { api } from '../api/client';

// Shown to admins only; the server checks the role again on every request.
export default function AdminControls() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');

  async function bowl() {
    setBusy(true); setMessage('');
    try {
      const { ball } = await api('/api/matches/demo/simulate', { method: 'POST' });
      setMessage(`Bowled: over ${ball.over + 1}, ball ${ball.ball}, ${ball.wicket ? 'wicket' : `${ball.runs} run${ball.runs === 1 ? '' : 's'}`}.`);
    } catch (err) { setMessage(err.message); }
    finally { setBusy(false); }
  }

  return (
    <section className="panel mb-3 flex flex-wrap items-center justify-between gap-2">
      <h2 className="panel-title">Admin</h2>
      <button type="button" className="btn" disabled={busy} onClick={bowl}>{busy ? 'Bowling…' : 'Bowl next ball'}</button>
      <p role="status" className="w-full text-sm text-muted">{message}</p>
    </section>
  );
}
