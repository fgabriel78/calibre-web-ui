import http from 'node:http';
import https from 'node:https';
import type { Request, Response } from 'express';
import type { CalibreManager } from './calibreManager.js';

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

export function createCalibreProxy(manager: CalibreManager) {
  return (req: Request, res: Response): void => {
    const target = manager.getProxyTarget();
    if (!target.baseUrl) {
      res.status(503).json({
        error: 'Calibre Content Server no está disponible todavía.',
      });
      return;
    }

    const base = new URL(target.baseUrl);
    const originalUrl = req.originalUrl; // e.g. /calibre/interface-data/init?num=50
    let upstreamPath: string;
    if (target.hasPrefix) {
      upstreamPath = originalUrl;
    } else {
      upstreamPath = originalUrl.replace(/^\/calibre(?=\/|\?|$)/, '') || '/';
    }

    const headers: http.OutgoingHttpHeaders = {};
    for (const [key, value] of Object.entries(req.headers)) {
      const lower = key.toLowerCase();
      if (HOP_BY_HOP_HEADERS.has(lower) || lower === 'host') continue;
      headers[key] = value;
    }
    headers.host = base.host;
    if (target.authHeader && !headers.authorization) {
      headers.authorization = target.authHeader;
    }

    const client = base.protocol === 'https:' ? https : http;
    const proxyReq = client.request(
      {
        protocol: base.protocol,
        hostname: base.hostname,
        port: base.port || (base.protocol === 'https:' ? 443 : 80),
        method: req.method,
        path: upstreamPath,
        headers,
      },
      (proxyRes) => {
        const resHeaders: http.OutgoingHttpHeaders = {};
        for (const [key, value] of Object.entries(proxyRes.headers)) {
          const lower = key.toLowerCase();
          if (HOP_BY_HOP_HEADERS.has(lower)) continue;
          if (lower === 'location' && typeof value === 'string' && !target.hasPrefix && value.startsWith('/')) {
            resHeaders[key] = `/calibre${value}`;
            continue;
          }
          resHeaders[key] = value;
        }
        res.writeHead(proxyRes.statusCode ?? 502, resHeaders);
        proxyRes.pipe(res);
      }
    );

    proxyReq.on('error', (err) => {
      if (!res.headersSent) {
        res.status(502).json({
          error: 'No se pudo contactar con calibre-server',
          detail: err.message,
        });
      } else {
        res.end();
      }
    });

    req.on('aborted', () => {
      proxyReq.destroy();
    });

    req.pipe(proxyReq);
  };
}
