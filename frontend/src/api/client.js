const API = import.meta.env.VITE_API_URL || '';
export function getToken() { return localStorage.getItem('krikbuzz_token') || ''; }
export function setSession(data) { localStorage.setItem('krikbuzz_token', data.token); localStorage.setItem('krikbuzz_user', JSON.stringify(data.user)); }
export function getUser() { try { return JSON.parse(localStorage.getItem('krikbuzz_user') || 'null'); } catch { return null; } }
export function logout() { localStorage.removeItem('krikbuzz_token'); localStorage.removeItem('krikbuzz_user'); }
export async function api(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (getToken()) headers.Authorization = `Bearer ${getToken()}`;
  const response = await fetch(`${API}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}
