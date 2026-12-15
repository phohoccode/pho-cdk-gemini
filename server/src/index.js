import express from 'express';
import compression from 'compression';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { apiRouter } from './routes/api.js';
import { createUpstreamProxy } from './routes/proxy.js';
import { createG3mRouter } from './providers/g3m/index.js';
import { createProviderRouter } from './providers/registry.js';
import { store } from './store.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_G3M_UPSTREAM_URL = 'https://bullshit.services/api/v1/gemini-3m';

export function createApp(options = {}) {
  const app = express();
  const upstreamUrl =
    options.upstreamUrl !== undefined
      ? options.upstreamUrl
      : (process.env.UPSTREAM_URL || '').trim();
  const g3mUpstreamUrl =
    options.g3mUpstreamUrl !== undefined
      ? options.g3mUpstreamUrl
      : (process.env.G3M_UPSTREAM_URL ?? DEFAULT_G3M_UPSTREAM_URL).trim();

  app.use(cors());
  app.use(
    compression({
      filter(req, res) {
        if (req.path === '/api/stream' || req.originalUrl?.startsWith('/api/stream')) {
          return false;
        }
        const accept = String(req.headers.accept || '');
        if (accept.includes('text/event-stream')) {
          return false;
        }
        const contentType = String(res.getHeader('Content-Type') || '');
        if (contentType.includes('text/event-stream')) {
          return false;
        }
        return compression.filter(req, res);
      },
    })
  );
  app.use(express.json({ limit: '2mb' }));

  app.get('/healthz', (_req, res) => {
    res.json({
      ok: true,
      mode: upstreamUrl ? 'proxy' : 'local',
      g3mEnabled: Boolean(g3mUpstreamUrl),
    });
  });

  if (!upstreamUrl) {
    store.ensureLoaded();
  }

  const legacyMiddleware = upstreamUrl ? createUpstreamProxy(upstreamUrl) : apiRouter;
  const providers = [];
  if (g3mUpstreamUrl) {
    providers.push({
      name: 'g3m',
      matchKey: (key) => String(key || '').trim().toUpperCase().startsWith('G3M-'),
      router: createG3mRouter(g3mUpstreamUrl, options.g3mOptions),
    });
  }

  app.use('/api', createProviderRouter({ legacyMiddleware, providers }));

  const clientDist = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(clientDist)) {
    app.use(
      express.static(clientDist, {
        setHeaders(res, filePath) {
          const normalizedPath = filePath.replace(/\\/g, '/');
          if (normalizedPath.endsWith('sw.js')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
          } else if (normalizedPath.endsWith('manifest.webmanifest')) {
            res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache');
          } else if (normalizedPath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          } else if (normalizedPath.includes('/assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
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
