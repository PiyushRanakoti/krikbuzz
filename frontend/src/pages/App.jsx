import { useCallback, useEffect, useRef, useState } from 'react';
import AuthPanel from '../components/AuthPanel';
import Scoreboard from '../components/Scoreboard';
import BallFeed from '../components/BallFeed';
import Predictions from '../components/Predictions';
import Leaderboard from '../components/Leaderboard';
import Chat from '../components/Chat';
import AskMatch from '../components/AskMatch';
import useMatchSocket from '../hooks/useMatchSocket';
import { api, getUser, logout } from '../api/client';

export default function App() {
  const [user, setUser] = useState(getUser());
  const [match, setMatch] = useState(null); const [balls, setBalls] = useState([]);
  const [messages, setMessages] = useState([]); const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const lastSeq = useRef(0);
  const onBall = useCallback(ball => {
    if (ball.seq <= lastSeq.current) return;
    lastSeq.current = ball.seq;
    setBalls(old => [...old, ball].slice(-300));
    setMatch(old => old ? { ...old, latestSeq: ball.seq, loop: ball.loop } : old);
  }, []);
  const onChat = useCallback(message => setMessages(old => old.some(m => m.id === message.id) ? old : [...old, message]), []);
  const connection = useMatchSocket('demo', onBall, onChat, lastSeq);
  const refresh = useCallback(async () => {
    try {
      const [matches, ballData, board] = await Promise.all([api('/api/matches'), api(`/api/matches/demo/balls?since=${lastSeq.current}`), api('/api/matches/demo/leaderboard')]);
      setMatch(matches[0] || null); setBalls(old => {
        const map = new Map(old.map(b => [b.seq, b]));
        (matches[0]?.recentBalls || []).forEach(b => map.set(b.seq, b));
        ballData.balls.forEach(b => map.set(b.seq, b));
        const all = [...map.values()].sort((a, b) => a.seq - b.seq).slice(-300);
        if (all.length) lastSeq.current = Math.max(lastSeq.current, all[all.length - 1].seq);
        return all;
      }); setLeaderboard(board.leaderboard || []); setError('');
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { refresh(); const timer = setInterval(refresh, 2500); return () => clearInterval(timer); }, [refresh]);
  useEffect(() => {
    api('/api/matches/demo/chat').then(data => setMessages(data.messages || [])).catch(() => {});
  }, []);
  const latest = balls[balls.length - 1];
  const target = latest ? (latest.innings === 1 && latest.over === 19 ? { innings: 2, over: 0 } : latest.innings === 2 && latest.over === 19 ? { innings: 1, over: 0 } : { innings: latest.innings, over: latest.over + 1 }) : { innings: 1, over: 0 };
  return <main className="mx-auto max-w-5xl p-3 sm:p-5">
    <header className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-900 p-4 text-white">
      <div><h1 className="text-2xl font-bold">Krikbuzz Live</h1><p className="text-xs text-slate-300">Real-time cricket match centre</p></div>
      <div className="flex items-center gap-3 text-sm"><span aria-live="polite">{connection === 'live' ? '● Connected' : '◌ Reconnecting'}</span>{user ? <><span>{user.name}</span><button className="underline" onClick={() => { logout(); setUser(null); }}>Log out</button></> : null}</div>
    </header>
    {error && <p role="alert" className="mb-3 rounded bg-red-100 p-3 text-sm text-red-800">{error}</p>}
    <div className="grid gap-3 md:grid-cols-2">
      <div className="space-y-3"><Scoreboard match={match} /><BallFeed balls={balls} loading={loading} /><AskMatch /></div>
      <div className="space-y-3"><Predictions target={target} user={user} /><Leaderboard rows={leaderboard} /><Chat user={user} messages={messages} setMessages={setMessages} />
        {!user && <AuthPanel onLogin={setUser} />}
      </div>
    </div>
    <footer className="py-5 text-center text-xs text-gray-500">{loading ? 'Loading match data…' : 'Match data updates automatically.'}</footer>
  </main>;
}
