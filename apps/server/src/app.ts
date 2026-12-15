import { createServer, type Server as HttpServer } from 'node:http';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import type { Logger } from 'pino';
import { defaultTiming, type Timing } from './config';
import { RoomManager } from './game/RoomManager';
import { createApiRouter } from './http/routes';
import { MemoryPersistence } from './persistence/MemoryPersistence';
import type { Persistence } from './persistence/Persistence';
import { MemoryRoomStore } from './store/MemoryRoomStore';
import type { RoomStore } from './store/RoomStore';
import { createSocketLayer } from './socket/socketServer';
import { createLogger } from './logger';

export interface AppOptions {
  origins?: string[];
  store?: RoomStore;
  persistence?: Persistence;
  logger?: Logger;
  timing?: Partial<Timing>;
  rng?: () => number;
}

export interface BastaApp {
  httpServer: HttpServer;
  manager: RoomManager;
  listen(port: number): Promise<number>;
  close(): Promise<void>;
}

export function createApp(options: AppOptions = {}): BastaApp {
  const logger = options.logger ?? createLogger('silent');
  const origins = options.origins ?? ['http://localhost:5173'];
  const store = options.store ?? new MemoryRoomStore();
  const persistence = options.persistence ?? new MemoryPersistence();

  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: origins }));
  app.use(express.json({ limit: '20kb' }));
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', uptime: process.uptime(), store: store.constructor.name });
  });

  const httpServer = createServer(app);
  const sockets = createSocketLayer(httpServer, { origins, persistence, logger });
  const manager = new RoomManager({
    store,
    persistence,
    emitter: sockets.emitter,
    logger,
    timing: { ...defaultTiming(), ...options.timing },
    ...(options.rng ? { rng: options.rng } : {}),
  });
  sockets.bind(manager);
  app.use('/api', createApiRouter({ manager, persistence }));

  app.use((_req, res) => void res.status(404).json({ error: 'No encontrado' }));
  app.use(
    (err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
      logger.error({ err: err.message }, 'http error');
      res.status(500).json({ error: 'Error interno' });
    },
  );

  return {
    httpServer,
    manager,
    listen: (port) =>
      new Promise((resolve) => {
        httpServer.listen(port, () => {
          const addr = httpServer.address();
          resolve(typeof addr === 'object' && addr ? addr.port : port);
        });
      }),
    async close() {
      await manager.close();
      await new Promise<void>((resolve) => {
        sockets.io.close(() => resolve());
      });
      await store.close();
      await persistence.close();
    },
  };
}
