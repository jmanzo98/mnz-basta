import type { SavedCategorySet } from '@basta/shared';
import { MAX_SETS_PER_GUEST, type Persistence, type StoredProfile } from './Persistence';

export class MemoryPersistence implements Persistence {
  private readonly profiles = new Map<string, StoredProfile>();
  private readonly sets = new Map<string, SavedCategorySet[]>();

  async getProfile(guestId: string) {
    return this.profiles.get(guestId) ?? null;
  }
  async upsertProfile(guestId: string, data: Pick<StoredProfile, 'nickname' | 'avatarId'>) {
    const prev = this.profiles.get(guestId);
    const next: StoredProfile = {
      gamesPlayed: 0,
      wins: 0,
      totalScore: 0,
      ...prev,
      ...data,
      guestId,
    };
    this.profiles.set(guestId, next);
    return next;
  }
  async recordGame(guestId: string, r: { won: boolean; score: number }) {
    const p = this.profiles.get(guestId);
    if (!p) return;
    p.gamesPlayed += 1;
    p.wins += r.won ? 1 : 0;
    p.totalScore += r.score;
  }
  async listSets(guestId: string) {
    return [...(this.sets.get(guestId) ?? [])];
  }
  async saveSet(guestId: string, set: SavedCategorySet) {
    const list = this.sets.get(guestId) ?? [];
    const idx = list.findIndex((s) => s.name === set.name);
    if (idx === -1 && list.length >= MAX_SETS_PER_GUEST) return null;
    if (idx === -1) list.push(set);
    else list[idx] = set;
    this.sets.set(guestId, list);
    return set;
  }
  async deleteSet(guestId: string, name: string) {
    const list = this.sets.get(guestId) ?? [];
    const next = list.filter((s) => s.name !== name);
    this.sets.set(guestId, next);
    return next.length !== list.length;
  }
  async close() {}
}
