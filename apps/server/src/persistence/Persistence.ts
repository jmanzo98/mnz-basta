import type { AvatarId, SavedCategorySet } from '@basta/shared';

export interface StoredProfile {
  guestId: string;
  nickname: string;
  avatarId: AvatarId;
  gamesPlayed: number;
  wins: number;
  totalScore: number;
}

export const MAX_SETS_PER_GUEST = 20;

export interface Persistence {
  getProfile(guestId: string): Promise<StoredProfile | null>;
  upsertProfile(
    guestId: string,
    data: { nickname: string; avatarId: AvatarId },
  ): Promise<StoredProfile>;
  recordGame(guestId: string, result: { won: boolean; score: number }): Promise<void>;
  listSets(guestId: string): Promise<SavedCategorySet[]>;
  /** Crea o reemplaza (por nombre). Devuelve `null` si se superó el máximo de sets. */
  saveSet(guestId: string, set: SavedCategorySet): Promise<SavedCategorySet | null>;
  deleteSet(guestId: string, name: string): Promise<boolean>;
  close(): Promise<void>;
}
