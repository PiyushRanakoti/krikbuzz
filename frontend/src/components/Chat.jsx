import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client';
import { initials } from './stats';

export default function Chat({ user, messages, setMessages, loadError, onLogin, visible }) {
  const [text, setText] = useState(''); const [error, setError] = useState('');
  const [pending, setPending] = useState([]); // Sent, still being checked by the server.
  const list = useRef(null);
  const nextKey = useRef(0);
  // Hide a pending copy as soon as the real message arrives over the socket.
  const waiting = pending.filter(p => !messages.some(m => m.name === user?.name && m.text === p.text && !p.before.has(m.id)));

  // Keep the newest message in view, including when the tab is first opened.
  useEffect(() => { if (list.current) list.current.scrollTop = list.current.scrollHeight; }, [messages, pending, visible]);

  // The message shows at once; other fans see it only after it passes moderation.
  async function send(e) {
    e.preventDefault(); setError('');
    const sent = text.trim();
    if (!sent) return;
    const item = { key: nextKey.current++, text: sent, before: new Set(messages.map(m => m.id)) };
    setPending(old => [...old, item]);
    setText('');
    try {
      const data = await api('/api/matches/demo/chat', { method: 'POST', body: JSON.stringify({ text: sent }) });
      setMessages(old => old.some(m => m.id === data.message.id) ? old : [...old, data.message]);
    } catch (err) {
      setError(`Not sent: ${err.message}`);
      setText(current => current || sent);
    } finally { setPending(old => old.filter(p => p.key !== item.key)); }
  }

  return (
    <section className="panel">
      <h2 className="panel-title mb-3">Fan chat</h2>
      <div ref={list} className="mb-3 h-[38vh] space-y-2 overflow-y-auto lg:h-72" role="log" aria-label="Chat messages" tabIndex="0">
        {loadError && <p className="text-leather">Could not load earlier messages: {loadError}</p>}
        {!messages.length && !waiting.length && !loadError && <p className="text-muted">No messages yet. Say something about the last over.</p>}
        {messages.slice(-50).map(m => {
          const mine = m.name === user?.name;
          return (
            <div key={m.id} className={`flex items-end gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
              <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-mint text-xs font-semibold text-heading">{initials(m.name)}</span>
              <p className={`max-w-[78%] break-words rounded-2xl px-3 py-2 ${mine ? 'rounded-br-sm bg-field text-white' : 'rounded-bl-sm bg-mint'}`}>
                <span className={`block text-xs font-semibold ${mine ? 'text-rope' : 'text-accent'}`}>{m.name}</span>{m.text}
              </p>
            </div>
          );
        })}
        {waiting.map(p => (
          <div key={`pending-${p.key}`} className="flex flex-row-reverse items-end gap-2 opacity-70">
            <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-mint text-xs font-semibold text-heading">{initials(user?.name || '')}</span>
            <p className="max-w-[78%] break-words rounded-2xl rounded-br-sm bg-field px-3 py-2 text-white">
              <span className="block text-xs font-semibold text-rope">Sending…</span>{p.text}
            </p>
          </div>
        ))}
      </div>
      {user ? (
        <form onSubmit={send} className="flex gap-2">
          <label className="sr-only" htmlFor="chat-text">Chat message</label>
          <input id="chat-text" className="field flex-1" maxLength="400" value={text} onChange={e => setText(e.target.value)} placeholder="Write a message" autoComplete="off" required />
          <button className="btn">Send</button>
        </form>
      ) : <button type="button" className="btn w-full" onClick={onLogin}>Log in to chat</button>}
      {error && <p role="alert" className="mt-2 text-leather">{error}</p>}
    </section>
  );
}
