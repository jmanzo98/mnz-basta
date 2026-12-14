import type { Ack, ClientToServerEvents, JoinResult, ServerToClientEvents } from '@basta/shared';
import { io, type Socket } from 'socket.io-client';
import { SERVER_URL } from './config';
import { getGuestId } from './guest';

export type BastaSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export const socket: BastaSocket = io(SERVER_URL, {
  autoConnect: false,
  transports: ['websocket', 'polling'],
  reconnectionDelayMax: 3000,
  auth: (cb) => cb({ guestId: getGuestId() }),
});

type Events = ClientToServerEvents;
export type PayloadOf<E extends keyof Events> = Events[E] extends (
  payload: infer P,
  ack: never,
) => void
  ? P
  : never;
export type DataOf<E extends keyof Events> = Events[E] extends (
  payload: never,
  ack: (res: Ack<infer R>) => void,
) => void
  ? R
  : never;

const ACK_TIMEOUT_MS = 8000;

export function ensureConnected(): Promise<void> {
  if (socket.connected) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off('connect', onConnect);
      reject(new Error('timeout'));
    }, ACK_TIMEOUT_MS);
    const onConnect = () => {
      clearTimeout(timer);
      resolve();
    };
    socket.once('connect', onConnect);
    if (!socket.active) socket.connect();
  });
}

/** Emite un evento con ack tipado. Nunca lanza: devuelve `{ ok: false }` en error de red. */
export async function emitAck<E extends keyof Events>(
  event: E,
  payload: PayloadOf<E>,
): Promise<Ack<DataOf<E>>> {
  try {
    await ensureConnected();
  } catch {
    return { ok: false, code: 'INTERNAL', message: 'network' };
  }
  return new Promise((resolve) => {
    // El tipado genérico de socket.io no permite componer timeout + ack con uniones: se acota aquí.
    (
      socket.timeout(ACK_TIMEOUT_MS) as unknown as {
        emit: (
          e: string,
          p: unknown,
          cb: (err: Error | null, res?: Ack<DataOf<E>>) => void,
        ) => void;
      }
    ).emit(event, payload, (err, res) => {
      if (err || !res) resolve({ ok: false, code: 'INTERNAL', message: 'timeout' });
      else resolve(res);
    });
  });
}

export type { JoinResult };
