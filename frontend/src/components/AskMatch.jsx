import { useState } from 'react';
import { api } from '../api/client';
export default function AskMatch() {
  const [question, setQuestion] = useState(''); const [answer, setAnswer] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function ask(e) { e.preventDefault(); setBusy(true); setError(''); setAnswer(''); try { const data = await api('/api/matches/demo/ask', { method: 'POST', body: JSON.stringify({ question }) }); setAnswer(data.answer); } catch (err) { setError(err.message); } finally { setBusy(false); } }
  return <section className="rounded-lg bg-white p-4 shadow-sm"><h2 className="mb-3 font-bold">Ask the match</h2>
    <form onSubmit={ask} className="space-y-2"><label className="block text-sm" htmlFor="match-question">Question about this match</label><input id="match-question" className="w-full rounded border p-2 text-sm" maxLength="500" value={question} onChange={e => setQuestion(e.target.value)} placeholder="Who scored the most runs?" required /><button disabled={busy} className="rounded bg-blue-700 px-3 py-2 text-sm text-white disabled:opacity-50">{busy ? 'Thinking…' : 'Ask'}</button></form>
    {answer && <p className="mt-3 rounded bg-gray-50 p-3 text-sm" role="status">{answer}</p>}{error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
  </section>;
}
