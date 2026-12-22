import { useState } from 'react';
import { api } from '../api/client';
export default function Chat({ user, messages, setMessages }) {
  const [text, setText] = useState(''); const [error, setError] = useState('');
  async function send(e) {
    e.preventDefault(); setError('');
    try { const data = await api('/api/matches/demo/chat', { method: 'POST', body: JSON.stringify({ text }) }); setMessages(old => old.some(m => m.id === data.message.id) ? old : [...old, data.message]); setText(''); }
    catch (err) { setError(err.message); }
  }
  return <section className="rounded-lg bg-white p-4 shadow-sm">
    <h2 className="mb-3 font-bold">Fan chat</h2>
    <div className="mb-3 max-h-48 space-y-2 overflow-y-auto" aria-live="polite">
      {!messages.length && <p className="text-sm text-gray-500">No chat messages yet.</p>}
      {messages.slice(-30).map(m => <p key={m.id || `${m.createdAt}-${m.name}`} className="break-words text-sm"><strong>{m.name}: </strong>{m.text}</p>)}
    </div>
    {user ? <form onSubmit={send} className="flex gap-2"><label className="sr-only" htmlFor="chat-text">Chat message</label><input id="chat-text" className="min-w-0 flex-1 rounded border p-2 text-sm" maxLength="400" value={text} onChange={e => setText(e.target.value)} placeholder="Write a message…" required /><button className="rounded bg-blue-700 px-3 text-sm text-white">Send</button></form> : <p className="text-sm text-gray-600">Log in to chat.</p>}
    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
  </section>;
}
