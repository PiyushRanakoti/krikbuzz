import { useEffect, useRef, useState } from 'react';
import { api, setSession } from '../api/client';

// Login/signup sheet. A native <dialog> gives focus trapping and Escape to close.
export default function AuthPanel({ open, notice, onClose, onLogin }) {
  const dialog = useRef(null);
  const [mode, setMode] = useState('login');
  const [name, setName] = useState(''); const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [error, setError] = useState(''); const [busy, setBusy] = useState(false);

  useEffect(() => {
    const el = dialog.current;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  async function submit(e) {
    e.preventDefault(); setBusy(true); setError('');
    try {
      const body = mode === 'login' ? { email, password } : { name, email, password };
      const data = await api(`/api/auth/${mode}`, { method: 'POST', body: JSON.stringify(body) });
      setSession(data); setPassword(''); onLogin(data.user);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  return (
    <dialog ref={dialog} onClose={onClose} aria-labelledby="auth-title" className="mb-0 w-full max-w-md rounded-t-3xl bg-card p-5 text-ink backdrop:bg-pitch/70 sm:mb-auto sm:rounded-3xl">
      <div className="mb-3 flex items-center justify-between">
        <h2 id="auth-title" className="panel-title">{mode === 'login' ? 'Log in' : 'Create fan account'}</h2>
        <button type="button" onClick={onClose} className="min-h-[44px] px-2 text-muted underline">Close</button>
      </div>
      {notice && <p className="mb-3 rounded-lg bg-amber-100 text-slate-900 p-2 text-sm">{notice}</p>}
      <form onSubmit={submit} className="space-y-3">
        {mode === 'signup' && <label className="block text-sm font-semibold">Name<input className="field mt-1 font-normal" autoComplete="name" value={name} onChange={e => setName(e.target.value)} required /></label>}
        <label className="block text-sm font-semibold">Email<input type="email" className="field mt-1 font-normal" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} required /></label>
        <label className="block text-sm font-semibold">Password (8 or more characters)<input type="password" minLength="8" className="field mt-1 font-normal" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={password} onChange={e => setPassword(e.target.value)} required /></label>
        {error && <p role="alert" className="text-leather">{error}</p>}
        <button disabled={busy} className="btn w-full">{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Sign up'}</button>
      </form>
      <button type="button" className="mt-2 min-h-[44px] text-accent underline" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }}>
        {mode === 'login' ? 'Create an account' : 'I already have an account'}
      </button>
    </dialog>
  );
}
