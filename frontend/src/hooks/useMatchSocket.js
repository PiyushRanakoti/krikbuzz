import { useEffect, useRef, useState } from 'react';
export default function useMatchSocket(matchId, onBall, onChat, lastSeq) {
  const [status, setStatus] = useState('connecting');
  const callbacks = useRef({ onBall, onChat });
  callbacks.current = { onBall, onChat };
  useEffect(() => {
    let socket, retry, stopped = false, delay = 1000;
    const connect = () => {
      if (stopped) return;
      const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
      socket = new WebSocket(`${scheme}//${location.host}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeq.current}`);
      socket.onopen = () => { setStatus('live'); delay = 1000; };
      socket.onmessage = event => {
        try { const data = JSON.parse(event.data); if (data.type === 'ball') callbacks.current.onBall(data); if (data.type === 'chat') callbacks.current.onChat(data.message); } catch { /* Ignore malformed frames. */ }
      };
      socket.onclose = () => { if (!stopped) { setStatus('reconnecting'); retry = setTimeout(connect, delay); delay = Math.min(delay * 2, 10000); } };
      socket.onerror = () => setStatus('reconnecting');
    };
    connect();
    return () => { stopped = true; clearTimeout(retry); socket?.close(); };
  }, [matchId]);
  return status;
}
