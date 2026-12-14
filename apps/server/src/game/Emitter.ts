import type { ServerToClientEvents } from '@basta/shared';

/** Canal de salida del gestor de salas: lo implementa la capa de sockets (o un mock en pruebas). */
export interface Emitter {
  toPlayer<E extends keyof ServerToClientEvents>(
    playerId: string,
    event: E,
    ...args: Parameters<ServerToClientEvents[E]>
  ): void;
  toRoom<E extends keyof ServerToClientEvents>(
    code: string,
    event: E,
    ...args: Parameters<ServerToClientEvents[E]>
  ): void;
  /** Suscribe al jugador al canal de la sala. */
  attach(playerId: string, code: string): void;
  /** Quita al jugador del canal de la sala. */
  detach(playerId: string, code: string): void;
}
