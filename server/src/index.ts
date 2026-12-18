import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { CalibreManager, type ConnectRequest } from './calibreManager.js';
import { loadConfig } from './config.js';
import { createCalibreProxy } from './proxy.js';

async function main(): Promise<void> {
  const config = loadConfig();
  const manager = new CalibreManager(config);
  const app = express();

  app.disable('x-powered-by');

  // Proxy all native Calibre Content Server endpoints BEFORE body parsers so binary uploads stream raw
  const proxyHandler = createCalibreProxy(manager);
  app.use('/calibre', proxyHandler);

  // System control endpoints for managing local calibre-server or switching external server
  const systemRouter = express.Router();
  systemRouter.use(express.json({ limit: '2mb' }));

  systemRouter.get('/status', (_req, res) => {
    res.json(manager.getStatus());
  });

  const requireSystemMutations: express.RequestHandler = (_req, res, next) => {
    if (!config.allowSystemMutations) {
      res.status(403).json({
        error: 'La modificación de la configuración del servidor está deshabilitada (ALLOW_SYSTEM_MUTATIONS=false).',
      });
      return;
    }
    next();
  };

  systemRouter.post('/discover', requireSystemMutations, async (_req, res) => {
    await manager.discoverLocalInstallation();
    res.json(manager.getStatus());
  });

  systemRouter.post('/connect', requireSystemMutations, async (req, res) => {
    try {
      const body = req.body as ConnectRequest;
      const status = await manager.configure(body);
      res.json(status);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  systemRouter.post('/restart', requireSystemMutations, async (_req, res) => {
    try {
      const status = await manager.restart();
      res.json(status);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.use('/api/system', systemRouter);

  // Serve built frontend in production
  if (fs.existsSync(config.webDistDir)) {
    app.use(express.static(config.webDistDir));
    app.get(/^\/(?!api\/|calibre(?:\/|$)).*/, (_req, res) => {
      res.sendFile(path.join(config.webDistDir, 'index.html'));
    });
  } else {
    app.get('/', (_req, res) => {
      res.status(200).send(
        'Calibre Web Studio gateway activo. Ejecuta `npm run dev` para usar el frontend en desarrollo o `npm run build` para servirlo aquí.'
      );
    });
  }

  const server = app.listen(config.port, config.host, () => {
    console.log(`[gateway] Escuchando en http://${config.host}:${config.port}`);
  });

  // Start / connect to Calibre asynchronously so gateway is immediately responsive
  void manager.initialize().then(() => {
    const st = manager.getStatus();
    console.log(
      `[gateway] Calibre (${st.mode}) -> ${st.connected ? 'CONECTADO' : 'NO CONECTADO'} (${st.targetBaseUrl})`
    );
  });

  const shutdown = async () => {
    console.log('\n[gateway] Cerrando servidor...');
    server.close();
    await manager.stopManaged();
    process.exit(0);
  };

  process.on('SIGINT', () => void shutdown());
  process.on('SIGTERM', () => void shutdown());
}

main().catch((err) => {
  console.error('[gateway] Error fatal:', err);
  process.exit(1);
});
