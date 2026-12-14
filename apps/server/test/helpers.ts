import { randomUUID } from 'node:crypto';
import { io, type Socket } from 'socket.io-client';
import {
  makeDefaultSettings,
  type Ack,
  type GuestProfile,
  type RoomPhase,
  type RoomSettingsPatch,
  type RoomSnapshot,
} from '@basta/shared';
import { createApp, type BastaApp } from '../src/app';
import type { Timing } from '../src/config';

export const FAST: Partial<Timing> = {
  countdownMs: 30,
  letterDrawMs: 30,
  stopGraceMs: 60,
  answerToleranceMs: 40,
  resultsMs: 150,
  reconnectWindowMs: 300,
  timeScale: 20,
};

export interface TestServer {
  app: BastaApp;
  url: string;
  clients: Client[];
  client(name?: string, guestId?: string): Promise<Client>;
  stop(): Promise<void>;
}

export async function startServer(timing: Partial<Timing> = FAST): Promise<TestServer> {
  const app = createApp({ timing, origins: ['*'] });
  const port = await app.listen(0);
  const url = `http://127.0.0.1:${port}`;
  const clients: Client[] = [];
  return {
    app,
    url,
    clients,
    async client(name = 'Jugador', guestId = `guest-${randomUUID()}`) {
      const c = await Client.connect(url, guestId, name);
      clients.push(c);
      return c;
    },
    async stop() {
      for (const c of clients) c.socket.disconnect();
      await app.close();
    },
  };
}

interface LogEntry {
  event: string;
  data: unknown;
}

export class Client {
  readonly log: LogEntry[] = [];
  state: RoomSnapshot | null = null;
  private waiters: (() => void)[] = [];

  private constructor(
    readonly socket: Socket,
    readonly guest: GuestProfile,
  ) {
    socket.onAny((event: string, data: unknown) => {
      this.log.push({ event, data });
      if (event === 'room:state') this.state = data as RoomSnapshot;
      if (event === 'room:patch' && this.state) this.state = { ...this.state, ...(data as object) };
      for (const w of this.waiters.splice(0)) w();
    });
  }

  static async connect(url: string, guestId: string, nickname: string): Promise<Client> {
    const socket = io(url, { auth: { guestId }, transports: ['websocket'], forceNew: true });
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });
    return new Client(socket, {
      guestId,
      nickname,
      avatarId: 'gato',
    });
  }

  get id(): string {
    return this.guest.guestId;
  }

  emit<T = undefined>(event: string, payload: unknown = {}): Promise<Ack<T>> {
    return new Promise((resolve) => {
      this.socket.emit(event, payload, (res: Ack<T>) => resolve(res));
    });
  }

  async create(settings: RoomSettingsPatch = {}): Promise<string> {
    const res = await this.emit<{ snapshot: RoomSnapshot }>('room:create', {
      guest: this.guest,
      settings: makeDefaultSettings(settings),
    });
    if (!res.ok) throw new Error(`create failed: ${res.message}`);
    this.state = res.data.snapshot;
    return res.data.snapshot.code;
  }

  async join(code: string, password?: string): Promise<Ack<{ snapshot: RoomSnapshot }>> {
    const res = await this.emit<{ snapshot: RoomSnapshot }>('room:join', {
      guest: this.guest,
      code,
      ...(password ? { password } : {}),
    });
    if (res.ok) this.state = res.data.snapshot;
    return res;
  }

  /** Espera a que el log contenga un evento que cumpla el predicado (revisa también lo ya recibido). */
  async waitFor<T = unknown>(
    event: string,
    pred: (data: T) => boolean = () => true,
    timeoutMs = 8000,
  ): Promise<T> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      const hit = this.log.find((l) => l.event === event && pred(l.data as T));
      if (hit) return hit.data as T;
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new Error(`timeout esperando ${event} (${this.guest.nickname})`);
      await new Promise<void>((resolve) => {
        const t = setTimeout(resolve, remaining);
        this.waiters.push(() => {
          clearTimeout(t);
          resolve();
        });
      });
    }
  }

  waitPhase(phase: RoomPhase, round?: number): Promise<RoomSnapshot> {
    return this.waitFor<RoomSnapshot>(
      'room:state',
      (s) => s.phase === phase && (round === undefined || s.round === round),
    );
  }

  count(event: string): number {
    return this.log.filter((l) => l.event === event).length;
  }
}

/** Respuesta válida y distinta para cada (jugador, categoría). */
export const answerFor = (letter: string, playerIdx: number, catIdx: number): string =>
  `${letter}p${playerIdx}c${catIdx}`;
