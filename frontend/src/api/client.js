// Empty when the backend serves this page. On a separate host (Vercel), set VITE_API_URL to the backend address.
export const API = (import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '');

// Storage can throw in private mode, so every access is guarded.
function read(key) { try { return localStorage.getItem(key); } catch { return null; } }
export function getToken() { return read('krikbuzz_token') || ''; }
export function getUser() { try { return JSON.parse(read('krikbuzz_user') || 'null'); } catch { return null; } }
export function setSession(data) {
  try { localStorage.setItem('krikbuzz_token', data.token); localStorage.setItem('krikbuzz_user', JSON.stringify(data.user)); } catch { /* Session lasts until reload. */ }
}
export function logout() {
  try { localStorage.removeItem('krikbuzz_token'); localStorage.removeItem('krikbuzz_user'); } catch { /* Nothing stored. */ }
}

export async function api(path, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(`${API}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    // An expired token signs the user out so they can log in again.
    if (response.status === 401 && token && !path.startsWith('/api/auth/')) {
      logout();
      window.dispatchEvent(new Event('session-expired'));
    }
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}
