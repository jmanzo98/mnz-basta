import { PrismaClient } from '@prisma/client';
import {
  AvatarIdSchema,
  CategorySchema,
  DEFAULT_AVATAR_ID,
  type SavedCategorySet,
} from '@basta/shared';
import { z } from 'zod';
import { MAX_SETS_PER_GUEST, type Persistence, type StoredProfile } from './Persistence';

const CategoriesSchema = z.array(CategorySchema);

export class PrismaPersistence implements Persistence {
  private readonly prisma: PrismaClient;

  constructor(databaseUrl?: string) {
    this.prisma = databaseUrl
      ? new PrismaClient({ datasources: { db: { url: databaseUrl } } })
      : new PrismaClient();
  }

  async getProfile(guestId: string): Promise<StoredProfile | null> {
    const row = await this.prisma.guestProfile.findUnique({ where: { guestId } });
    return row ? this.toProfile(row) : null;
  }

  async upsertProfile(guestId: string, data: Pick<StoredProfile, 'nickname' | 'avatarId'>) {
    // La columna `avatar` guarda el id del avatar (p. ej. "zorro").
    const avatar = data.avatarId;
    const row = await this.prisma.guestProfile.upsert({
      where: { guestId },
      create: { guestId, nickname: data.nickname, avatar },
      update: { nickname: data.nickname, avatar },
    });
    return this.toProfile(row);
  }

  async recordGame(guestId: string, r: { won: boolean; score: number }) {
    await this.prisma.guestProfile.updateMany({
      where: { guestId },
      data: {
        gamesPlayed: { increment: 1 },
        wins: { increment: r.won ? 1 : 0 },
        totalScore: { increment: r.score },
      },
    });
  }

  async listSets(guestId: string): Promise<SavedCategorySet[]> {
    const rows = await this.prisma.categorySet.findMany({
      where: { guestId },
      orderBy: { createdAt: 'asc' },
    });
    return rows.flatMap((r) => {
      const parsed = CategoriesSchema.safeParse(JSON.parse(r.categories));
      return parsed.success ? [{ name: r.name, categories: parsed.data }] : [];
    });
  }

  async saveSet(guestId: string, set: SavedCategorySet) {
    const existing = await this.prisma.categorySet.findUnique({
      where: { guestId_name: { guestId, name: set.name } },
    });
    if (
      !existing &&
      (await this.prisma.categorySet.count({ where: { guestId } })) >= MAX_SETS_PER_GUEST
    ) {
      return null;
    }
    const categories = JSON.stringify(set.categories);
    await this.prisma.categorySet.upsert({
      where: { guestId_name: { guestId, name: set.name } },
      create: { guestId, name: set.name, categories },
      update: { categories },
    });
    return set;
  }

  async deleteSet(guestId: string, name: string) {
    const res = await this.prisma.categorySet.deleteMany({ where: { guestId, name } });
    return res.count > 0;
  }

  async close() {
    await this.prisma.$disconnect();
  }

  private toProfile(row: {
    guestId: string;
    nickname: string;
    avatar: string;
    gamesPlayed: number;
    wins: number;
    totalScore: number;
  }): StoredProfile {
    return {
      guestId: row.guestId,
      nickname: row.nickname,
      // Filas antiguas (JSON de formas geométricas) caen al avatar por defecto.
      avatarId: AvatarIdSchema.catch(DEFAULT_AVATAR_ID).parse(row.avatar),
      gamesPlayed: row.gamesPlayed,
      wins: row.wins,
      totalScore: row.totalScore,
    };
  }
}
