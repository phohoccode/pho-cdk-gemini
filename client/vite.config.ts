import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'path'

function stampServiceWorker(): Plugin {
  return {
    name: 'pho-stamp-sw',
    apply: 'build',
    closeBundle() {
      const swPath = path.resolve(__dirname, 'dist/sw.js')
      if (!fs.existsSync(swPath)) return
      const content = fs.readFileSync(swPath, 'utf8')
      fs.writeFileSync(
        swPath,
        content.replace('__PHO_BUILD_HASH__', String(Date.now())),
        'utf8'
      )
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), stampServiceWorker()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/react-router') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'react-vendor';
          }
          if (normalized.includes('/node_modules/lucide-react/')) {
            return 'icons-vendor';
          }
          if (
            normalized.includes('/components/liquid-glass/engine.ts') ||
            normalized.includes('/components/liquid-glass/dom-snapshot.ts') ||
            normalized.includes('/components/liquid-glass/glass-sweep.ts') ||
            normalized.includes('/components/liquid-glass/glass-wave') ||
            normalized.includes('/components/liquid-glass/glass-gather.ts') ||
            normalized.includes('/components/liquid-glass/controls/glass/')
          ) {
            return 'liquid-glass-engine';
          }
          return undefined;
        },
      },
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api/': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
})
