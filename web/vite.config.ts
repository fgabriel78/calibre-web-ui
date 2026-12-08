import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const GATEWAY_URL = process.env.VITE_GATEWAY_URL || 'http://127.0.0.1:4173';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: GATEWAY_URL,
        changeOrigin: true,
      },
      '/calibre': {
        target: GATEWAY_URL,
        changeOrigin: true,
      },
    },
  },
});
