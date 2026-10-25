import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, './src') },
  },
  server: {
    port: 5174,
    // Bind all interfaces: default host:'localhost' resolved ::1-only, so
    // IPv4 localhost requests missed the app (and could hit a stray server
    // squatting 0.0.0.0:5174 — regression doc 2026-10-18).
    host: true,
    proxy: {
      // FRONTEND-PROMPT §1: API base /api → Vite proxy → backend :4000 (dev).
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
})
