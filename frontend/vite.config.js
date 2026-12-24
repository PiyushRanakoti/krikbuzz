import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The backend listens on 3000 by default; set BACKEND_PORT if yours differs.
const port = process.env.BACKEND_PORT || 3000;

// Writes sw.js with the list of built files, so the app shell is saved for offline use.
const serviceWorker = () => ({
  name: 'service-worker',
  generateBundle(_options, bundle) {
    const files = ['/', '/manifest.webmanifest', '/icon-192.png', ...Object.keys(bundle).filter(f => /\.(js|css|woff2)$/.test(f)).map(f => `/${f}`)];
    const version = Object.keys(bundle).join().split('').reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 0);
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const CACHE = 'krikbuzz-${version}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || url.pathname.startsWith('/api')) return;
  // Pages: network first, so updates arrive. Built files never change, so cache first.
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match('/')));
  else e.respondWith(caches.match(e.request, { ignoreVary: true }).then(hit => hit || fetch(e.request)));
});
self.addEventListener('push', e => {
  const data = e.data ? e.data.json() : {};
  e.waitUntil(self.registration.showNotification(data.title || 'Krikbuzz Live', { body: data.body, icon: '/icon-192.png', tag: 'wicket', renotify: true }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(list => (list[0] ? list[0].focus() : self.clients.openWindow('/'))));
});
` });
  }
});

export default defineConfig({
  plugins: [react(), serviceWorker()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': { target: `http://localhost:${port}`, changeOrigin: true },
      '/ws': { target: `ws://localhost:${port}`, ws: true }
    }
  }
});
