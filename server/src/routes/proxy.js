export function createUpstreamProxy(upstreamBaseUrl) {
  const baseUrl = upstreamBaseUrl.replace(/\/+$/, '');

  return async function upstreamProxyMiddleware(req, res) {
    const targetUrl = `${baseUrl}${req.originalUrl}`;
    const abortController = new AbortController();
    let clientClosed = false;

    res.on('close', () => {
      if (!res.writableFinished) {
        clientClosed = true;
        abortController.abort();
      }
    });

    const headers = {
      Accept: req.get('accept') || 'application/json',
    };

    const contentType = req.get('content-type');
    if (contentType) {
      headers['Content-Type'] = contentType;
    }

    const cdkHeader = req.get('x-pixel-cdk');
    if (cdkHeader) {
      headers['X-Pixel-CDK'] = cdkHeader;
    }

    const method = req.method.toUpperCase();
    const hasBody = !['GET', 'HEAD'].includes(method);
    let body;
    if (hasBody && req.body !== undefined) {
      body = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
      if (!headers['Content-Type']) {
        headers['Content-Type'] = 'application/json';
      }
    }

    try {
      const upstreamRes = await fetch(targetUrl, {
        method,
        headers,
        body,
        signal: abortController.signal,
      });

      const respContentType = upstreamRes.headers.get('content-type') || '';
      res.status(upstreamRes.status);

      const retryAfter = upstreamRes.headers.get('retry-after');
      if (retryAfter) {
        res.setHeader('Retry-After', retryAfter);
      }

      if (respContentType.includes('text/event-stream') && upstreamRes.body) {
        res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.setHeader('Connection', 'keep-alive');
        res.flushHeaders?.();

        const reader = upstreamRes.body.getReader();
        try {
          while (!clientClosed) {
            const { done, value } = await reader.read();
            if (done) break;
            res.write(Buffer.from(value));
          }
        } finally {
          reader.releaseLock();
          if (!res.writableEnded) {
            res.end();
          }
        }
        return;
      }

      if (respContentType) {
        res.setHeader('Content-Type', respContentType);
      }

      const buf = Buffer.from(await upstreamRes.arrayBuffer());
      return res.send(buf);
    } catch (err) {
      if (clientClosed || err?.name === 'AbortError') {
        if (!res.writableEnded) res.end();
        return;
      }
      return res.status(502).json({
        success: false,
        valid: false,
        detail: `Upstream proxy error: ${err instanceof Error ? err.message : 'Connection failed'}`,
      });
    }
  };
}
