import { useEffect, useState } from 'react';
import { currentTheme, setTheme } from '../api/theme';
import { playSound, setSound, soundOn, unlockSound } from '../api/sound';
import { currentSubscription, disableAlerts, enableAlerts } from '../api/push';

const ICONS = {
  soundOn: 'M5 9v6h4l5 4V5L9 9H5zm12 0a4 4 0 010 6m2-9a8 8 0 010 12',
  soundOff: 'M5 9v6h4l5 4V5L9 9H5zm12 1l4 4m0-4l-4 4',
  bell: 'M6 16v-5a6 6 0 0112 0v5l2 2H4l2-2zm4 5h4',
  sun: 'M12 8a4 4 0 100 8 4 4 0 000-8zm0-6v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19',
  moon: 'M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z'
};

function IconButton({ icon, label, pressed, onClick }) {
  return (
    <button type="button" aria-label={label} aria-pressed={pressed} title={label} onClick={onClick}
      className={`grid h-10 w-9 shrink-0 place-items-center rounded-full ${pressed ? 'bg-rope text-pitch' : 'bg-white/10'}`}>
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[icon]} /></svg>
    </button>
  );
}

// Sound, wicket alerts and theme buttons.
export default function HeaderControls({ onNotice }) {
  const [sound, setSoundState] = useState(soundOn);
  const [alerts, setAlerts] = useState(false);
  const [theme, setThemeState] = useState(currentTheme);
  useEffect(() => { currentSubscription().then(s => setAlerts(Boolean(s))).catch(() => {}); }, []);

  async function toggleAlerts() {
    try {
      if (alerts) { await disableAlerts(); setAlerts(false); onNotice('Wicket alerts are off.'); }
      else { await enableAlerts(); setAlerts(true); onNotice('Wicket alerts are on.'); }
    } catch (err) { onNotice(err.message); }
  }

  return (
    <div className="flex gap-1">
      <IconButton icon={sound ? 'soundOn' : 'soundOff'} label="Sound effects" pressed={sound}
        onClick={() => { const on = !sound; setSound(on); setSoundState(on); if (on) { unlockSound(); setTimeout(() => playSound('four'), 50); } }} />
      <IconButton icon="bell" label="Wicket alerts" pressed={alerts} onClick={toggleAlerts} />
      <IconButton icon={theme === 'dark' ? 'sun' : 'moon'} label="Dark theme" pressed={theme === 'dark'}
        onClick={() => { const next = theme === 'dark' ? 'light' : 'dark'; setTheme(next); setThemeState(next); }} />
    </div>
  );
}
