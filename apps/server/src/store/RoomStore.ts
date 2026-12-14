import type { RoomState } from '../domain/types';

/** Almacén de salas. Permite cambiar memoria por Redis sin tocar la lógica de juego. */
export interface RoomStore {
  get(code: string): Promise<RoomState | null>;
  save(room: RoomState): Promise<void>;
  delete(code: string): Promise<void>;
  list(): Promise<RoomState[]>;
  has(code: string): Promise<boolean>;
  close(): Promise<void>;
}
