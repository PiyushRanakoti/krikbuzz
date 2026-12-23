import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';

export default function Chat({ user, messages, setMessages, loadError, onLogin, visible }) {
  const [text, setText] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  const list = useRef(null);

  // Keep the newest message in view, including when the tab is first opened.
  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [messages, visible]);

  async function send(e) {
    e.preventDefault(); setError(''); setBusy(true);
    try {
      const data = await api('/api/matches/demo/chat', { method: 'POST', body: JSON.stringify({ text }) });
      setMessages(old => old.some(m => m.id === data.message.id) ? old : [...old, data.message]);
      setText('');
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <section className="panel">
      <h2 className="panel-title mb-3">Fan chat</h2>
      <div ref={list} className="mb-3 h-[38vh] space-y-2 overflow-y-auto lg:h-72" role="log" aria-label="Chat messages" tabIndex="0">
        {loadError && <p className="text-leather">Could not load earlier messages: {loadError}</p>}
        {!messages.length && !loadError && <p className="text-muted">No messages yet. Say something about the last over.</p>}
        {messages.slice(-50).map(m => (
          <p key={m.id} className="w-fit max-w-[90%] break-words rounded-xl rounded-tl-sm bg-mint px-3 py-2">
            <span className="block text-sm font-semibold text-field">{m.name}</span>{m.text}
          </p>
        ))}
      </div>
      {user ? (
        <form onSubmit={send} className="flex gap-2">
          <label className="sr-only" htmlFor="chat-text">Chat message</label>
          <input id="chat-text" className="field flex-1" maxLength="400" value={text} onChange={e => setText(e.target.value)} placeholder="Write a message" autoComplete="off" required />
          <button disabled={busy} className="btn">Send</button>
        </form>
      ) : <button type="button" className="btn w-full" onClick={onLogin}>Log in to chat</button>}
      {error && <p role="alert" className="mt-2 text-leather">{error}</p>}
    </section>
  );
}
