import type { RoomState } from '../domain/types';
import type { RoomStore } from './RoomStore';

export class MemoryRoomStore implements RoomStore {
  private readonly rooms = new Map<string, RoomState>();

  async get(code: string): Promise<RoomState | null> {
    return this.rooms.get(code) ?? null;
  }
  async save(room: RoomState): Promise<void> {
    this.rooms.set(room.code, room);
  }
  async delete(code: string): Promise<void> {
    this.rooms.delete(code);
  }
  async list(): Promise<RoomState[]> {
    return [...this.rooms.values()];
  }
  async has(code: string): Promise<boolean> {
    return this.rooms.has(code);
  }
  async close(): Promise<void> {
    this.rooms.clear();
  }
}
