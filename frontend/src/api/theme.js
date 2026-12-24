// Light or dark. Follows the device until the fan chooses.
export const currentTheme = () => (document.documentElement.classList.contains('dark') ? 'dark' : 'light');

export function setTheme(theme) {
  document.documentElement.classList.toggle('dark', theme === 'dark');
  try { localStorage.setItem('krikbuzz_theme', theme); } catch { /* Lasts until reload. */ }
}
