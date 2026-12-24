import { useState } from 'react';
import { api } from '../api/client';

const EXAMPLES = ['What is the score?', 'Who has scored the most runs?', 'Who has taken the most wickets?'];

// Speech recognition is built into some browsers only; the microphone is hidden elsewhere.
const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

const VOICE_ERRORS = {
  'not-allowed': 'Allow microphone access for this site, then try again.',
  'service-not-allowed': 'Voice input is turned off on this device. Turn on dictation, or type your question.',
  'audio-capture': 'No microphone was found.',
  'no-speech': 'No speech was heard. Tap the microphone and start speaking straight away.',
  network: 'This browser could not reach its speech service. Try Google Chrome, or type your question.',
  'language-not-supported': 'This browser does not support voice input here. Type your question instead.'
};

function speak(text) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

export default function AskMatch() {
  const [listening, setListening] = useState(false);
  const [question, setQuestion] = useState(''); const [answer, setAnswer] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);

  function listen() {
    const recognition = new Recognition();
    recognition.lang = 'en-IN';
    recognition.onresult = event => ask(event.results[0][0].transcript.slice(0, 500), true);
    recognition.onerror = event => setError(VOICE_ERRORS[event.error] || `Voice input failed (${event.error}). Type your question instead.`);
    recognition.onend = () => setListening(false);
    window.speechSynthesis?.cancel();
    setError(''); setListening(true);
    recognition.start();
  }

  // A spoken question gets a spoken answer.
  async function ask(text, spoken) {
    setQuestion(text); setBusy(true); setError(''); setAnswer('');
    try {
      const data = await api('/api/matches/demo/ask', { method: 'POST', body: JSON.stringify({ question: text }) });
      setAnswer(data.answer);
      if (spoken) speak(data.answer);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <section className="panel">
      <h2 className="panel-title mb-3">Ask the match</h2>
      <form onSubmit={e => { e.preventDefault(); ask(question); }}>
        <label className="mb-1 block text-sm font-semibold" htmlFor="match-question">Your question about this match</label>
        <div className="flex gap-2">
          <input id="match-question" className="field min-w-0 flex-1" maxLength="500" value={question} onChange={e => setQuestion(e.target.value)} required />
          {Recognition && (
            <button type="button" onClick={listen} disabled={busy || listening} aria-label={listening ? 'Listening' : 'Ask by voice'} className={`grid min-h-[44px] w-11 shrink-0 place-items-center rounded-xl ring-1 ring-line ${listening ? 'animate-pulse bg-leather text-white' : 'text-accent'}`}>
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></svg>
            </button>
          )}
          <button disabled={busy} className="btn">{busy ? 'Asking…' : 'Ask'}</button>
        </div>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {EXAMPLES.map(example => (
          <button key={example} type="button" disabled={busy} onClick={() => ask(example)} className="min-h-[40px] rounded-full border border-line px-3 text-sm text-accent hover:bg-mint">{example}</button>
        ))}
      </div>
      {listening && <p role="status" className="mt-2 text-sm text-muted">Listening. Ask your question.</p>}
      <div aria-live="polite">{answer && <p className="mt-3 rounded-xl bg-mint p-3">{answer}</p>}</div>
      {answer && window.speechSynthesis && <button type="button" onClick={() => speak(answer)} className="mt-1 min-h-[40px] text-sm font-semibold text-accent underline">Read aloud</button>}
      {error && <p role="alert" className="mt-2 text-leather">{error}</p>}
    </section>
  );
}
