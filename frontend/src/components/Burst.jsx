const COLOURS = ['#c6ff3d', '#ffc933', '#4fd8ff', '#ff5d8f', '#ffffff'];

// Confetti pieces fly out from the centre; positions come from the index, so no randomness is needed.
function Confetti() {
  return Array.from({ length: 40 }, (_, i) => (
    <span key={i} className="confetti" style={{
      background: COLOURS[i % COLOURS.length],
      '--x': `${Math.cos(i * 2.4) * (30 + (i % 7) * 7)}vmin`,
      '--y': `${Math.sin(i * 2.4) * (30 + (i % 5) * 10)}vmin`,
      '--r': `${i * 47}deg`
    }} />
  ));
}

// Full-screen moment for a boundary, wicket or prediction win. It never blocks taps.
export default function Burst({ burst }) {
  if (!burst) return null;
  return (
    <div key={burst.id} className={`burst burst-${burst.kind}`} aria-hidden={burst.kind === 'win' ? undefined : true} role={burst.kind === 'win' ? 'status' : undefined}>
      {burst.kind !== 'wicket' && <Confetti />}
      <div className="burst-word">
        <p className="font-score text-[22vmin] font-bold uppercase leading-none">{burst.title}</p>
        <p className="text-lg font-semibold">{burst.text}</p>
      </div>
    </div>
  );
}
