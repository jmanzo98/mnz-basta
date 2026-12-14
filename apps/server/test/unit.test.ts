import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { RoundResults } from '@basta/shared';
import { maskProfanity } from '../src/domain/profanity';
import { computeStats } from '../src/game/stats';
import { MemoryPersistence } from '../src/persistence/MemoryPersistence';
import { MAX_SETS_PER_GUEST, type Persistence } from '../src/persistence/Persistence';
import { PrismaPersistence } from '../src/persistence/PrismaPersistence';
import { TokenBucket } from '../src/socket/rateLimit';
import { MemoryRoomStore } from '../src/store/MemoryRoomStore';

const avatarId = 'panda' as const;
const cats = [
  { id: 'a', label: 'A', custom: false },
  { id: 'b', label: 'B', custom: false },
  { id: 'c', label: 'C', custom: false },
];

describe('TokenBucket', () => {
  it('permite ráfagas y recarga con el tiempo', () => {
    let t = 0;
    const b = new TokenBucket(2, 1, () => t);
    expect([b.take(), b.take(), b.take()]).toEqual([true, true, false]);
    t = 1000;
    expect(b.take()).toBe(true);
    expect(b.take()).toBe(false);
  });
});

describe('maskProfanity', () => {
  it('enmascara con y sin tildes, sin tocar el resto', () => {
    expect(maskProfanity('qué Mierda, hola')).toBe('qué ******, hola');
    expect(maskProfanity('cabrón')).toBe('******');
    expect(maskProfanity('Shit happens')).toBe('**** happens');
    expect(maskProfanity('computadora')).toBe('computadora');
  });
});

describe('computeStats', () => {
  const answer = (
    raw: string,
    points: number,
    outcome: 'unique' | 'solo' | 'duplicate' | 'invalid',
  ) => ({
    raw,
    normalized: raw,
    auto: { status: 'ok' as const, reasons: [] },
    valid: outcome !== 'invalid',
    outcome,
    points,
  });
  it('mejores respuestas, más únicas y más BASTA', () => {
    const history: RoundResults[] = [
      {
        round: 1,
        letter: 'A',
        stoppedBy: 'p1',
        totals: {},
        scores: [
          {
            playerId: 'p1',
            categoryPoints: 30,
            stopAdjustment: 5,
            total: 35,
            answers: { x: answer('Ala', 20, 'solo'), y: answer('Ave', 10, 'unique') },
          },
          {
            playerId: 'p2',
            categoryPoints: 5,
            stopAdjustment: 0,
            total: 5,
            answers: { x: answer('Ajo', 5, 'duplicate'), y: answer('Mal', 0, 'invalid') },
          },
        ],
      },
    ];
    const s = computeStats(history);
    expect(s.bestAnswers.map((b) => b.answer)).toEqual(['Ala', 'Ave', 'Ajo']);
    expect(s.mostUnique).toEqual({ playerId: 'p1', count: 2 });
    expect(s.mostStops).toEqual({ playerId: 'p1', count: 1 });
    expect(computeStats([])).toEqual({ bestAnswers: [], mostUnique: null, mostStops: null });
  });
});

describe('MemoryRoomStore', () => {
  it('guarda, lista y borra', async () => {
    const s = new MemoryRoomStore();
    const room = { code: 'AAAAAA' } as never;
    await s.save(room);
    expect(await s.has('AAAAAA')).toBe(true);
    expect(await s.list()).toHaveLength(1);
    expect(await s.get('AAAAAA')).toBe(room);
    await s.delete('AAAAAA');
    expect(await s.get('AAAAAA')).toBeNull();
    await s.close();
  });
});

function persistenceSuite(name: string, make: () => { p: Persistence; cleanup?: () => void }) {
  describe(name, () => {
    it('perfiles, estadísticas y sets', async () => {
      const { p, cleanup } = make();
      try {
        expect(await p.getProfile('g1')).toBeNull();
        const prof = await p.upsertProfile('g1', { nickname: 'Ana', avatarId });
        expect(prof).toMatchObject({ guestId: 'g1', nickname: 'Ana', gamesPlayed: 0 });
        await p.upsertProfile('g1', { nickname: 'Ana B', avatarId });
        await p.recordGame('g1', { won: true, score: 120 });
        await p.recordGame('g1', { won: false, score: 30 });
        await p.recordGame('nadie', { won: true, score: 1 });
        expect(await p.getProfile('g1')).toMatchObject({
          nickname: 'Ana B',
          gamesPlayed: 2,
          wins: 1,
          totalScore: 150,
        });

        expect(await p.saveSet('g1', { name: 'uno', categories: cats })).toBeTruthy();
        await p.saveSet('g1', { name: 'uno', categories: cats.slice(0, 3) });
        expect(await p.listSets('g1')).toHaveLength(1);
        for (let i = 0; i < MAX_SETS_PER_GUEST - 1; i++) {
          await p.saveSet('g1', { name: `s${i}`, categories: cats });
        }
        expect(await p.saveSet('g1', { name: 'extra', categories: cats })).toBeNull();
        expect(await p.deleteSet('g1', 'uno')).toBe(true);
        expect(await p.deleteSet('g1', 'uno')).toBe(false);
        expect(await p.saveSet('g1', { name: 'extra', categories: cats })).toBeTruthy();
      } finally {
        await p.close();
        cleanup?.();
      }
    });
  });
}

persistenceSuite('MemoryPersistence', () => ({ p: new MemoryPersistence() }));

persistenceSuite('PrismaPersistence (SQLite)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'basta-db-'));
  const file = join(dir, 'test.db');
  copyFileSync(join(__dirname, '..', 'prisma', 'dev.db'), file);
  return {
    p: new PrismaPersistence(`file:${file.replace(/\\/g, '/')}`),
    cleanup: () => rmSync(dir, { recursive: true, force: true }),
  };
});
