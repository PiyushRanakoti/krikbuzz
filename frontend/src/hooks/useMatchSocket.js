import { useEffect, useRef, useState } from 'react';
import { API } from '../api/client';

// Keeps one WebSocket open and reconnects with backoff, resuming after the last ball seen.
export default function useMatchSocket(matchId, enabled, onBall, onChat, onSummary, lastSeq) {
  const [status, setStatus] = useState('connecting');
  const callbacks = useRef({ onBall, onChat, onSummary });
  callbacks.current = { onBall, onChat, onSummary };

  useEffect(() => {
    if (!enabled) return undefined; // Wait until we know where to resume from.
    let socket, retry, stopped = false, delay = 1000;
    const connect = () => {
      const base = (API || location.origin).replace(/^http/, 'ws'); // http to ws, https to wss.
      socket = new WebSocket(`${base}/ws?matchId=${encodeURIComponent(matchId)}&since=${lastSeq.current}`);
      socket.onopen = () => { setStatus('live'); delay = 1000; };
      socket.onmessage = event => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'ball') callbacks.current.onBall(data);
          if (data.type === 'chat') callbacks.current.onChat(data.message);
          if (data.type === 'summary') callbacks.current.onSummary();
        } catch { /* Ignore malformed frames. */ }
      };
      socket.onclose = () => {
        if (stopped) return;
        setStatus('reconnecting');
        retry = setTimeout(connect, delay);
        delay = Math.min(delay * 2, 10000);
      };
    };
    connect();
    return () => { stopped = true; clearTimeout(retry); socket?.close(); };
  }, [matchId, enabled, lastSeq]);

  return status;
}
