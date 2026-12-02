import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { apiRouter } from './routes/api.js';
import { createUpstreamProxy } from './routes/proxy.js';
import { store } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp(options = {}) {
  const app = express();
  const upstreamUrl =
    options.upstreamUrl !== undefined
      ? options.upstreamUrl
      : (process.env.UPSTREAM_URL || '').trim();

  app.use(cors());
  app.use(express.json({ limit: '2mb' }));

  app.get('/healthz', (_req, res) => {
    res.json({ ok: true, mode: upstreamUrl ? 'proxy' : 'local' });
  });

  if (upstreamUrl) {
    app.use('/api', createUpstreamProxy(upstreamUrl));
  } else {
    store.ensureLoaded();
    app.use('/api', apiRouter);
  }

  const clientDist = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDist)) {
    app.use(
      express.static(clientDist, {
        setHeaders(res, filePath) {
          if (filePath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (filePath.endsWith('manifest.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
          } else if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) return next();
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  return app;
}

const isMain =
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const port = Number(process.env.PORT) || 3001;
  const upstream = (process.env.UPSTREAM_URL || '').trim();
  const app = createApp({ upstreamUrl: upstream });
  app.listen(port, () => {
    console.log(
      upstream
        ? `Pho CDK API Proxy running on http://localhost:${port} -> ${upstream}`
        : `Pho CDK Local API running on http://localhost:${port}`
    );
  });
}
