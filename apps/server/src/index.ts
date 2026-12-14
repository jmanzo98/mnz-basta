import { createApp } from './app';
import { loadEnv, timingForPreset } from './config';
import { createLogger } from './logger';
import { PrismaPersistence } from './persistence/PrismaPersistence';
import { MemoryRoomStore } from './store/MemoryRoomStore';
import { RedisRoomStore } from './store/RedisRoomStore';

const env = loadEnv();
const logger = createLogger(env.LOG_LEVEL, env.NODE_ENV !== 'production');

const store =
  env.ROOM_STORE === 'redis' ? new RedisRoomStore(env.REDIS_URL) : new MemoryRoomStore();
const persistence = new PrismaPersistence(env.DATABASE_URL);
const app = createApp({
  origins: env.CLIENT_ORIGIN.split(',').map((s) => s.trim()),
  store,
  persistence,
  logger,
  timing: timingForPreset(env.TIMING_PRESET),
});

await app.manager.recover();
const port = await app.listen(env.PORT);
logger.info({ port, store: env.ROOM_STORE }, 'basta server listening');

const shutdown = (signal: string) => {
  logger.info({ signal }, 'shutting down');
  void app.close().finally(() => process.exit(0));
};
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
