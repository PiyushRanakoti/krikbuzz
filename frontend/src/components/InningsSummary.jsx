// Stays on screen until the fan closes it, or the next innings summary replaces it.
export default function InningsSummary({ summary, dismissed, onDismiss }) {
  if (!summary || dismissed === summary.id) return null;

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
