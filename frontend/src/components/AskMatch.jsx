import { useState } from 'react';
import { api } from '../api/client';

const EXAMPLES = ['What is the score?', 'Who has scored the most runs?', 'Who has taken the most wickets?'];

export default function AskMatch() {
  const [question, setQuestion] = useState(''); const [answer, setAnswer] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);

  async function ask(text) {
    setQuestion(text); setBusy(true); setError(''); setAnswer('');
    try {
      const data = await api('/api/matches/demo/ask', { method: 'POST', body: JSON.stringify({ question: text }) });
      setAnswer(data.answer);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <section className="panel">
      <h2 className="panel-title mb-3">Ask the match</h2>
      <form onSubmit={e => { e.preventDefault(); ask(question); }}>
        <label className="mb-1 block text-sm font-semibold" htmlFor="match-question">Your question about this match</label>
        <div className="flex gap-2">
          <input id="match-question" className="field flex-1" maxLength="500" value={question} onChange={e => setQuestion(e.target.value)} required />
          <button disabled={busy} className="btn">{busy ? 'Asking…' : 'Ask'}</button>
        </div>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {EXAMPLES.map(example => (
          <button key={example} type="button" disabled={busy} onClick={() => ask(example)} className="min-h-[40px] rounded-full border border-line px-3 text-sm text-accent hover:bg-mint">{example}</button>
        ))}
      </div>
      <div aria-live="polite">{answer && <p className="mt-3 rounded-xl bg-mint p-3">{answer}</p>}</div>
      {error && <p role="alert" className="mt-2 text-leather">{error}</p>}
    </section>
  );
}
