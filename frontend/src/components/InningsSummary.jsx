// Shown from the end of an innings until two overs into the next, or until closed.
export default function InningsSummary({ summary, latest, dismissed, onDismiss }) {
  if (!summary || !latest || dismissed === summary.id) return null;
  const nextLoop = summary.innings === 2 ? summary.loop + 1 : summary.loop;
  const atBreak = latest.loop === summary.loop && latest.innings === summary.innings;
  const justAfter = latest.loop === nextLoop && latest.innings === 3 - summary.innings && latest.over < 2;
  if (!atBreak && !justAfter) return null;

  return (
    <section className="panel mx-auto mb-4 w-[calc(100%-1.5rem)] max-w-6xl border-2 border-lime text-ink [&_:focus-visible]:outline-field" aria-live="polite">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="panel-title">Innings {summary.innings} summary</h2>
          <p className="mt-1 font-semibold">{summary.title}</p>
        </div>
        <button type="button" className="min-h-[44px] shrink-0 px-2 text-muted underline" onClick={() => onDismiss(summary.id)}>Close</button>
      </div>
      <ul className="mt-2 list-disc space-y-1 pl-5">
        {summary.highlights.map(line => <li key={line}>{line}</li>)}
      </ul>
    </section>
  );
}
