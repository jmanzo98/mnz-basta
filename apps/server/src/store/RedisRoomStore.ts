import { Redis } from 'ioredis';
import type { RoomState } from '../domain/types';
import type { RoomStore } from './RoomStore';

const PREFIX = 'basta:room:';
const TTL_SECONDS = 6 * 60 * 60;

/**
 * Persiste cada sala como JSON. Los temporizadores siguen viviendo en el proceso
 * (se re-armaron al arrancar con `RoomManager.recover()`), por lo que se asume una instancia activa.
 */
export class RedisRoomStore implements RoomStore {
  private readonly redis: Redis;

  constructor(url: string) {
    this.redis = new Redis(url, { maxRetriesPerRequest: 3 });
  }

  async get(code: string): Promise<RoomState | null> {
    const raw = await this.redis.get(PREFIX + code);
    return raw ? (JSON.parse(raw) as RoomState) : null;
  }
  async save(room: RoomState): Promise<void> {
    await this.redis.set(PREFIX + room.code, JSON.stringify(room), 'EX', TTL_SECONDS);
  }
  async delete(code: string): Promise<void> {
    await this.redis.del(PREFIX + code);
  }
  async has(code: string): Promise<boolean> {
    return (await this.redis.exists(PREFIX + code)) === 1;
  }
  async list(): Promise<RoomState[]> {
    const keys: string[] = [];
    let cursor = '0';
    do {
      const [next, batch] = await this.redis.scan(cursor, 'MATCH', `${PREFIX}*`, 'COUNT', 100);
      cursor = next;
      keys.push(...batch);
    } while (cursor !== '0');
    if (keys.length === 0) return [];
    const values = await this.redis.mget(keys);
    return values.filter((v): v is string => v !== null).map((v) => JSON.parse(v) as RoomState);
  }
  async close(): Promise<void> {
    await this.redis.quit();
  }
}
