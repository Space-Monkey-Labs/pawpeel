import fs from 'node:fs';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApiApp } from './src/server/apiApp.ts';
import { injectSeoHead } from './src/server/seoHtml.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);

function findPublicOrDistFile(relPath: string): string | null {
  const candidates = [
    path.join(__dirname, 'dist', relPath),
    path.join(__dirname, 'public', relPath),
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

async function startServer() {
  const app = createApiApp();

  // Return JSON 404 for unmatched /api/* endpoints instead of falling through to SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ detail: 'API route not found.' });
  });

  // Explicitly serve Stripe's Apple Pay domain verification file without enabling general dotfile access
  app.get('/.well-known/apple-developer-merchantid-domain-association', (_req, res) => {
    const filePath = findPublicOrDistFile(
      path.join('.well-known', 'apple-developer-merchantid-domain-association')
    );
    if (!filePath) {
      res.status(404).send('Not found');
      return;
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.sendFile(filePath);
  });

  // Explicitly serve SEO & AI Search (GEO) discovery files
  app.get('/llms.txt', (_req, res) => {
    const filePath = findPublicOrDistFile('llms.txt');
    if (!filePath) {
      res.status(404).send('Not found');
      return;
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.sendFile(filePath);
  });

  app.get('/robots.txt', (_req, res) => {
    const filePath = findPublicOrDistFile('robots.txt');
    if (!filePath) {
      res.status(404).send('Not found');
      return;
    }
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.sendFile(filePath);
  });

  app.get('/sitemap.xml', (_req, res) => {
    const filePath = findPublicOrDistFile('sitemap.xml');
    if (!filePath) {
      res.status(404).send('Not found');
      return;
    }
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.sendFile(filePath);
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use(async (req, res, next) => {
      if (req.method !== 'GET') return next();
      const accept = String(req.headers.accept || '');
      if (accept && !accept.includes('text/html') && !accept.includes('*/*')) {
        return next();
      }
      try {
        const indexPath = path.join(__dirname, 'index.html');
        const template = fs.readFileSync(indexPath, 'utf8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        const html = injectSeoHead(transformed, req.path);
        res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.join(__dirname, 'dist');
    const indexPath = path.join(distDir, 'index.html');
    const cachedTemplate = fs.existsSync(indexPath) ? fs.readFileSync(indexPath, 'utf8') : '';

    app.use(express.static(distDir, { index: false }));
    app.use((req, res) => {
      const template = cachedTemplate || fs.readFileSync(indexPath, 'utf8');
      const html = injectSeoHead(template, req.path);
      res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(html);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[PawPeel] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('[PawPeel] Fatal server startup error:', err);
  process.exit(1);
});
