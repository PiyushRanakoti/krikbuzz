const TABS = [
  ['feed', 'Live', 'M12 12h.01M8.5 8.5a5 5 0 000 7M15.5 8.5a5 5 0 010 7M5.6 5.6a9 9 0 000 12.8M18.4 5.6a9 9 0 010 12.8'],
  ['predict', 'Predict', 'M12 21a9 9 0 100-18 9 9 0 000 18zm0-5a4 4 0 100-8 4 4 0 000 8zm0-4h.01'],
  ['chat', 'Chat', 'M4 5h16v11H9l-5 4V5z'],
  ['ask', 'Ask', 'M9 9a3 3 0 115 2.2c-1 .7-2 1.3-2 2.8m0 4h.01']
];

// Bottom navigation on phones; hidden on wide screens, where every panel is visible.
export default function TabBar({ tab, onChange }) {
  return (
    <nav aria-label="Match sections" className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 border-t border-line bg-card/95 px-2 pt-1 pb-[max(0.25rem,env(safe-area-inset-bottom))] backdrop-blur lg:hidden">
      {TABS.map(([id, label, path]) => {
        const active = tab === id;
        return (
          <button key={id} type="button" aria-current={active ? 'page' : undefined} onClick={() => onChange(id)}
            className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 text-xs font-semibold ${active ? 'text-heading' : 'text-muted'}`}>
            <span className={`rounded-full px-4 py-0.5 ${active ? 'bg-rope text-pitch' : ''}`}>
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg>
            </span>
            {label}
          </button>
        );
      })}
    </nav>
  );
}
