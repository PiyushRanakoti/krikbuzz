import { useRef, useState } from 'react';

const EMOJIS = [['🔥', 'On fire'], ['👏', 'Applause'], ['😮', 'Wow'], ['🎉', 'Celebrate']];

// Tap to cheer. Reactions float up on this screen only; they are not sent to other fans.
export default function Reactions() {
  const [floating, setFloating] = useState([]);
  const next = useRef(0);
  function cheer(emoji) {
    const id = next.current++;
    setFloating(old => [...old.slice(-14), { id, emoji, left: 8 + (id * 37) % 80 }]);
    setTimeout(() => setFloating(old => old.filter(f => f.id !== id)), 1600);
  }
  return (
    <div className="relative mt-3 flex gap-2">
      {EMOJIS.map(([emoji, label]) => (
        <button key={label} type="button" aria-label={label} onClick={() => cheer(emoji)} className="h-11 flex-1 rounded-full bg-white/10 text-xl ring-1 ring-white/15 active:scale-90">{emoji}</button>
      ))}
      {floating.map(f => <span key={f.id} aria-hidden="true" className="float-up" style={{ left: `${f.left}%` }}>{f.emoji}</span>)}
    </div>
  );
}
