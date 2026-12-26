import { useCallback, useEffect, useRef, useState } from 'react';
import AuthPanel from '../components/AuthPanel';
import Scoreboard from '../components/Scoreboard';
import BallFeed from '../components/BallFeed';
import Predictions from '../components/Predictions';
import Leaderboard from '../components/Leaderboard';
import Chat from '../components/Chat';
import AskMatch from '../components/AskMatch';
import TabBar from '../components/TabBar';
import Burst from '../components/Burst';
import HeaderControls from '../components/HeaderControls';
import { playSound, unlockSound } from '../api/sound';
import InningsSummary from '../components/InningsSummary';
import { loadScorecard, saveScorecard } from '../api/offline';
import AdminControls from '../components/AdminControls';
import OverChart from '../components/OverChart';
import Scorecard from '../components/Scorecard';
import useMatchSocket from '../hooks/useMatchSocket';
import { api, getUser, logout } from '../api/client';

const HISTORY = 300; // Enough for both innings of the current match, for the runs graph.

// Combine ball lists by seq. Live frames have no commentary, so keep any we already have.
function mergeBalls(old, incoming) {
  const bySeq = new Map(old.map(b => [b.seq, b]));
  incoming.forEach(b => bySeq.set(b.seq, { ...bySeq.get(b.seq), ...b }));
  return [...bySeq.values()].sort((a, b) => a.seq - b.seq).slice(-320);
}

// The over after the one in progress. The server has the final say on locking.
function nextOver(latest) {
  if (!latest) return { innings: 1, over: 0 };
  if (latest.over === 19) return { innings: latest.innings === 1 ? 2 : 1, over: 0 };
  return { innings: latest.innings, over: latest.over + 1 };
}

export default function App() {
  const [user, setUser] = useState(getUser);
  const [auth, setAuth] = useState({ open: false, notice: '' });
  const [tab, setTab] = useState('feed');
  const [saved] = useState(loadScorecard); // Last scorecard, shown while offline.
  const [match, setMatch] = useState(saved?.match || null); const [balls, setBalls] = useState(saved?.balls || []);
  // The closed summary is remembered, so it does not come back after a reload.
  const [dismissed, setDismissed] = useState(() => { try { return localStorage.getItem('krikbuzz_closed_summary'); } catch { return null; } });
  const closeSummary = id => { setDismissed(id); try { localStorage.setItem('krikbuzz_closed_summary', id); } catch { /* Closed until reload. */ } };
  const [notice, setNotice] = useState(''); // Short message from the header buttons.
  const [burst, setBurst] = useState(null); // Full-screen moment, cleared after a short time.
  const points = useRef({ user: null, value: null });
  const [messages, setMessages] = useState([]); const [chatError, setChatError] = useState('');
  const [leaderboard, setLeaderboard] = useState([]);
  const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  const [slow, setSlow] = useState(false); // The first request is taking a while.
  const lastSeq = useRef(0); // Resume point for the socket; only the first load and live frames move it.

  // Score, commentary and leaderboard come from the API.
  const refresh = useCallback(async () => {
    try {
      const [matches, board] = await Promise.all([api('/api/matches'), api('/api/matches/demo/leaderboard')]);
      const current = matches[0] || null;
      setMatch(current);
      setBalls(old => mergeBalls(old, current?.recentBalls || []));
      setLeaderboard(board.leaderboard || []);
      setError('');
      return current;
    } catch (err) { setError(err.message); return null; }
    finally { setLoading(false); }
  }, []);

  // First load: fetch a short history, then open the socket from where it ends.
  const start = useCallback(async () => {
    const current = await refresh();
    if (!current) return;
    try {
      const data = await api(`/api/matches/demo/balls?since=${Math.max(0, current.latestSeq - HISTORY)}`);
      lastSeq.current = data.balls.length ? data.balls[data.balls.length - 1].seq : current.latestSeq;
      setBalls(old => mergeBalls(old, data.balls));
      setReady(true);
    } catch (err) { setError(err.message); }
  }, [refresh]);

  useEffect(() => { start(); }, [start]);
  useEffect(() => {
    if (!loading) { setSlow(false); return undefined; }
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, [loading]);
  useEffect(() => {
    const timer = setInterval(ready ? refresh : start, 5000);
    return () => clearInterval(timer);
  }, [ready, refresh, start]);

  useEffect(() => {
    // Merge with anything the socket delivered while history was loading.
    api('/api/matches/demo/chat')
      .then(data => setMessages(live => [...data.messages, ...live.filter(m => !data.messages.some(x => x.id === m.id))]))
      .catch(err => setChatError(err.message));
  }, []);

  useEffect(() => {
    const expired = () => { setUser(null); setAuth({ open: true, notice: 'Your session expired. Please log in again.' }); };
    window.addEventListener('session-expired', expired);
    return () => window.removeEventListener('session-expired', expired);
  }, []);

  const onBall = useCallback(ball => {
    if (ball.seq <= lastSeq.current) return;
    lastSeq.current = ball.seq;
    setBalls(old => mergeBalls(old, [ball]));
    // The score updates from the ball itself. Only a finished over needs a request, for the new leaderboard.
    if (ball.legal && ball.ball === 6) setTimeout(refresh, 800);
    if (ball.wicket) playSound('wicket');
    else if (ball.batRuns === 6) playSound('six');
    else if (ball.batRuns === 4) playSound('four');
    if (ball.wicket) setBurst({ id: ball.seq, kind: 'wicket', title: 'Wicket!', text: `${ball.batter} is out` });
    else if (ball.batRuns === 4 || ball.batRuns === 6) setBurst({ id: ball.seq, kind: 'boundary', title: ball.batRuns === 6 ? 'Six!' : 'Four!', text: ball.batter });
  }, [refresh]);
  const onChat = useCallback(message => setMessages(old => old.some(m => m.id === message.id) ? old : [...old, message]), []);
  const connection = useMatchSocket('demo', ready, onBall, onChat, refresh, lastSeq);
  useEffect(() => { if (ready && match) saveScorecard(match, balls); }, [ready, match, balls]);

  useEffect(() => {
    if (!burst) return undefined;
    const timer = setTimeout(() => setBurst(null), 1500);
    return () => clearTimeout(timer);
  }, [burst]);

  // Celebrate when this fan's points go up after an over is scored.
  useEffect(() => {
    if (loading) return;
    const mine = leaderboard.find(row => row._id === user?.id)?.points || 0;
    const before = points.current;
    points.current = { user: user?.id, value: mine };
    if (user && before.user === user.id && before.value !== null && mine > before.value) {
      setBurst({ id: `win-${mine}`, kind: 'win', title: `+${mine - before.value}`, text: 'Your prediction scored!' });
    }
  }, [leaderboard, loading, user]);

  useEffect(() => {
    window.addEventListener('pointerdown', unlockSound);
    window.addEventListener('keydown', unlockSound);
    return () => { window.removeEventListener('pointerdown', unlockSound); window.removeEventListener('keydown', unlockSound); };
  }, []);
  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const openLogin = () => setAuth({ open: true, notice: '' });
  const closeLogin = useCallback(() => setAuth({ open: false, notice: '' }), []);
  const latest = balls[balls.length - 1];
  const show = (...ids) => (ids.includes(tab) ? 'block' : 'hidden lg:block'); // Panels stay mounted so state survives tab changes.

  return (
    <div className="pb-24 lg:pb-10">
      {/* Header and scoreboard share one stadium-green backdrop. */}
      <div className="on-dark stadium pb-10 text-white">
        <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-3 py-3">
          <div>
            <h1 className="font-score text-2xl font-bold leading-none">Krikbuzz <span className="text-rope">Live</span></h1>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-white/75" role="status">
              <span className={`h-2 w-2 rounded-full ${connection === 'live' ? 'bg-rope' : 'animate-pulse bg-amber-400'}`} aria-hidden="true" />
              {connection === 'live' ? 'Live' : connection === 'connecting' ? 'Connecting' : 'Reconnecting'}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <HeaderControls onNotice={setNotice} />
            {user
              ? <><span className="hidden max-w-[10rem] truncate text-sm sm:inline">{user.name}</span><button type="button" className="min-h-[40px] shrink-0 rounded-full px-3 text-sm ring-1 ring-white/30" onClick={() => { logout(); setUser(null); }}>Log out</button></>
              : <button type="button" className="min-h-[40px] shrink-0 rounded-full bg-rope px-4 font-semibold text-pitch" onClick={openLogin}>Log in</button>}
          </div>
        </header>
        {notice && <p role="status" className="mx-3 mb-3 rounded-xl bg-white/15 px-3 py-2 text-sm">{notice}</p>}
        <InningsSummary summary={match?.summary} dismissed={dismissed} onDismiss={closeSummary} />
        <Scoreboard match={match} balls={balls} compact={tab !== 'feed'} />
      </div>

      {/* Content sheet overlaps the backdrop. */}
      <main className="relative -mt-6 rounded-t-3xl bg-mint pt-3">
        <div className="mx-auto max-w-6xl px-3">
          {connection === 'reconnecting' && <p className="mb-3 rounded-xl bg-amber-100 p-3 text-slate-900" role="status">Connection lost. Reconnecting, and missed balls will be filled in.</p>}
          {slow && <p className="mb-3 rounded-xl bg-amber-100 p-3 text-slate-900" role="status">The server is waking up. This can take up to a minute on the first visit.</p>}
          {user?.role === 'admin' && <AdminControls />}
          {error && (
            <div role="alert" className="mb-3 flex items-center justify-between gap-3 rounded-xl bg-red-100 p-3 text-leather">
              <span>{match && saved ? `Offline. Showing the last saved score (${new Date(saved.savedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}).` : `Could not load the match: ${error}`}</span>
              <button type="button" className="btn shrink-0" onClick={ready ? refresh : start}>Retry</button>
            </div>
          )}
          <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className={`${show('feed')} space-y-3`}>
              <OverChart balls={balls} />
              <Scorecard balls={balls} />
              <BallFeed balls={balls} loading={loading} />
            </div>
            <div className="space-y-3">
              <div className={`${show('predict')} space-y-3`}>
                <Predictions target={ready ? nextOver(latest) : null} user={user} onLogin={openLogin} />
                <Leaderboard rows={leaderboard} user={user} loading={loading} />
              </div>
              <div className={show('chat')}><Chat user={user} messages={messages} setMessages={setMessages} loadError={chatError} onLogin={openLogin} visible={tab === 'chat'} /></div>
              <div className={show('ask')}><AskMatch /></div>
            </div>
          </div>
        </div>
      </main>

      <Burst burst={burst} />
      <TabBar tab={tab} onChange={setTab} />
      <AuthPanel open={auth.open} notice={auth.notice} onClose={closeLogin} onLogin={u => { setUser(u); closeLogin(); }} />
    </div>
  );
}
