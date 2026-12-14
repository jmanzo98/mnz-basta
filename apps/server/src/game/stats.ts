import type { GameStats, RoundResults } from '@basta/shared';

/** Estadísticas de fin de partida a partir del historial de rondas. */
export function computeStats(history: readonly RoundResults[]): GameStats {
  const best: GameStats['bestAnswers'] = [];
  const uniques = new Map<string, number>();
  const stops = new Map<string, number>();

  for (const round of history) {
    if (round.stoppedBy) stops.set(round.stoppedBy, (stops.get(round.stoppedBy) ?? 0) + 1);
    for (const score of round.scores) {
      for (const [categoryId, a] of Object.entries(score.answers)) {
        if (a.points > 0) {
          best.push({ playerId: score.playerId, categoryId, answer: a.raw, points: a.points });
        }
        if (a.outcome === 'unique' || a.outcome === 'solo') {
          uniques.set(score.playerId, (uniques.get(score.playerId) ?? 0) + 1);
        }
      }
    }
  }

  const top = (m: Map<string, number>) => {
    let winner: { playerId: string; count: number } | null = null;
    for (const [playerId, count] of m) {
      if (!winner || count > winner.count) winner = { playerId, count };
    }
    return winner;
  };

  best.sort((a, b) => b.points - a.points);
  return { bestAnswers: best.slice(0, 3), mostUnique: top(uniques), mostStops: top(stops) };
}
