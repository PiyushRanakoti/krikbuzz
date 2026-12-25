// Short label and colour for one delivery, shared by the scoreboard and the feed.
export function ballLabel(ball) {
  if (ball.wicket) return 'W';
  if (ball.extraType === 'wide') return `${ball.runs}wd`;
  if (ball.extraType === 'no-ball') return `${ball.runs}nb`;
  if (ball.extraType === 'bye') return `${ball.runs}b`;
  return String(ball.runs);
}

export default function BallDot({ ball, onDark }) {
  let colour = onDark ? 'bg-white/10 text-white ring-1 ring-inset ring-white/20' : 'bg-mint text-ink';
  if (ball.extraType) colour = 'bg-amber-300 text-slate-900';
  if (ball.batRuns === 4) colour = onDark ? 'bg-white text-pitch' : 'bg-field text-white';
  if (ball.batRuns === 6) colour = 'bg-rope text-pitch';
  if (ball.wicket) colour = 'bg-leather text-white';
  return <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-full font-score text-lg font-bold ${colour}`}>{ballLabel(ball)}</span>;
}
