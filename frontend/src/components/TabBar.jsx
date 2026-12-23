const TABS = [['feed', 'Live'], ['predict', 'Predict'], ['chat', 'Chat'], ['ask', 'Ask']];

// Bottom navigation on phones; hidden on wide screens, where every panel is visible.
export default function TabBar({ tab, onChange }) {
  return (
    <nav aria-label="Match sections" className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-4 gap-1 border-t border-line bg-white p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:hidden">
      {TABS.map(([id, label]) => (
        <button key={id} type="button" aria-current={tab === id ? 'page' : undefined} onClick={() => onChange(id)}
          className={`min-h-[44px] rounded-xl font-semibold ${tab === id ? 'bg-pitch text-white' : 'text-muted hover:bg-mint'}`}>{label}</button>
      ))}
    </nav>
  );
}
