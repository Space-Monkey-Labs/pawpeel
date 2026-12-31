import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, type Plugin } from 'vite';
import { createApiApp } from './src/server/apiApp.ts';

function pawpeelApiPlugin(): Plugin {
  const attachApi = (middlewares: {
    use: (fn: (req: { url?: string }, res: unknown, next: () => void) => void) => void;
  }) => {
    const apiApp = createApiApp();
    middlewares.use((req, res, next) => {
      if (req.url && req.url.startsWith('/api/')) {
        apiApp(req as never, res as never, next);
        return;
      }
      next();
    });
  };

  return {
    name: 'pawpeel-api-middleware',
    configureServer(server) {
      if (server.config.server.middlewareMode) return;
      attachApi(server.middlewares);
    },
    configurePreviewServer(server) {
      attachApi(server.middlewares);
    },
  };
}

export default defineConfig({
  base: '/',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
  plugins: [react(), tailwindcss(), pawpeelApiPlugin()],
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-dom/client', 'lucide-react'],
  },
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      '@': path.resolve(import.meta.dirname, '.'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
    hmr: process.env.DISABLE_HMR !== 'true',
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
});
