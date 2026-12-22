import { useState } from 'react';
import { api, setSession } from '../api/client';
export default function AuthPanel({ onLogin }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try { const data = await api(`/api/auth/${mode}`, { method: 'POST', body: JSON.stringify(mode === 'login' ? { email, password } : { name, email, password }) }); setSession(data); onLogin(data.user); }
    catch (err) { setError(err.message); } finally { setBusy(false); }
  }
  return <section className="mx-auto mt-10 max-w-md rounded-lg bg-white p-5 shadow-sm">
    <h2 className="mb-4 text-xl font-bold">{mode === 'login' ? 'Log in' : 'Create fan account'}</h2>
    <form onSubmit={submit} className="space-y-3">
      {mode === 'signup' && <label className="block text-sm">Name<input aria-label="Name" className="mt-1 w-full rounded border p-2" value={name} onChange={e => setName(e.target.value)} required /></label>}
      <label className="block text-sm">Email<input type="email" aria-label="Email" className="mt-1 w-full rounded border p-2" value={email} onChange={e => setEmail(e.target.value)} required /></label>
      <label className="block text-sm">Password<input type="password" aria-label="Password" minLength="8" className="mt-1 w-full rounded border p-2" value={password} onChange={e => setPassword(e.target.value)} required /></label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button disabled={busy} className="w-full rounded bg-blue-700 p-2 text-white disabled:opacity-50">{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Sign up'}</button>
    </form>
    <button className="mt-3 text-sm text-blue-700 underline" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }}>{mode === 'login' ? 'Create an account' : 'I already have an account'}</button>
  </section>;
}
