import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The backend listens on 3000 by default; set BACKEND_PORT if yours differs.
const port = process.env.BACKEND_PORT || 3000;

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': { target: `http://localhost:${port}`, changeOrigin: true },
      '/ws': { target: `ws://localhost:${port}`, ws: true }
    }
  }
});
