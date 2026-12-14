import { hasContent, normalizeWord } from './text';
import { autoValidateAnswers, type AutoValidation } from './validation';

export interface ScoringRules {
  uniquePoints: number;
  duplicatePoints: number;
  soloBonusEnabled: boolean;
  soloPoints: number;
  stopBonusEnabled: boolean;
  stopBonusPoints: number;
  stopPenaltyEnabled: boolean;
  stopPenaltyPoints: number;
}

export const DEFAULT_SCORING_RULES: ScoringRules = {
  uniquePoints: 10,
  duplicatePoints: 5,
  soloBonusEnabled: true,
  soloPoints: 20,
  stopBonusEnabled: true,
  stopBonusPoints: 5,
  stopPenaltyEnabled: true,
  stopPenaltyPoints: 10,
};

export type AnswerOutcome = 'solo' | 'unique' | 'duplicate' | 'invalid' | 'empty';

export interface RoundPlayerInput {
  playerId: string;
  /** categoryId → respuesta cruda. */
  answers: Readonly<Record<string, string>>;
  pressedStop?: boolean;
}

export interface ScoredAnswer {
  raw: string;
  normalized: string;
  auto: AutoValidation;
  valid: boolean;
  outcome: AnswerOutcome;
  points: number;
}

export interface PlayerRoundScore {
  playerId: string;
  answers: Record<string, ScoredAnswer>;
  categoryPoints: number;
  /** Bonus (+) o penalización (−) por BASTA. */
  stopAdjustment: number;
  total: number;
}

export interface ScoreRoundInput {
  letter: string;
  categoryIds: readonly string[];
  players: readonly RoundPlayerInput[];
  /** Veredicto final de la votación: playerId → categoryId → válida. Ausente = sin objeción. */
  verdicts?: Readonly<Record<string, Readonly<Record<string, boolean>>>>;
  rules: ScoringRules;
}

/** ¿Cuenta la respuesta como válida? Combina validación automática y veredicto de la votación. */
export function isAnswerValid(auto: AutoValidation, verdict: boolean | undefined): boolean {
  if (auto.status === 'empty' || auto.status === 'invalid') return false;
  if (auto.reasons.includes('symbols_only')) return false;
  return verdict !== false;
}

/**
 * Agrupa las respuestas no vacías por categoría y forma normalizada.
 * Sirve para marcar "repetida" en la fase de validación.
 */
export function groupAnswers(
  players: readonly RoundPlayerInput[],
  categoryIds: readonly string[],
): Record<string, Record<string, string[]>> {
  const out: Record<string, Record<string, string[]>> = {};
  for (const categoryId of categoryIds) {
    const groups: Record<string, string[]> = {};
    for (const p of players) {
      const raw = p.answers[categoryId] ?? '';
      if (!hasContent(raw)) continue;
      const key = normalizeWord(raw);
      (groups[key] ??= []).push(p.playerId);
    }
    out[categoryId] = groups;
  }
  return out;
}

/** Calcula el puntaje de una ronda. Función pura. */
export function scoreRound(input: ScoreRoundInput): PlayerRoundScore[] {
  const { letter, categoryIds, players, verdicts, rules } = input;

  const autos = new Map<string, Record<string, AutoValidation>>();
  for (const p of players) {
    const filled: Record<string, string> = {};
    for (const id of categoryIds) filled[id] = p.answers[id] ?? '';
    autos.set(p.playerId, autoValidateAnswers(filled, letter));
  }

  const validity = (playerId: string, categoryId: string): boolean => {
    const auto = autos.get(playerId)?.[categoryId];
    if (!auto) return false;
    return isAnswerValid(auto, verdicts?.[playerId]?.[categoryId]);
  };

  // categoryId → forma normalizada → jugadores con respuesta VÁLIDA
  const validGroups = new Map<string, Map<string, string[]>>();
  const validCount = new Map<string, number>();
  for (const categoryId of categoryIds) {
    const groups = new Map<string, string[]>();
    let count = 0;
    for (const p of players) {
      if (!validity(p.playerId, categoryId)) continue;
      const key = normalizeWord(p.answers[categoryId] ?? '');
      const list = groups.get(key) ?? [];
      list.push(p.playerId);
      groups.set(key, list);
      count++;
    }
    validGroups.set(categoryId, groups);
    validCount.set(categoryId, count);
  }

  return players.map((p) => {
    const answers: Record<string, ScoredAnswer> = {};
    let categoryPoints = 0;
    let allValid = categoryIds.length > 0;

    for (const categoryId of categoryIds) {
      const raw = p.answers[categoryId] ?? '';
      const auto = autos.get(p.playerId)?.[categoryId] ?? { status: 'empty', reasons: ['empty'] };
      const normalized = normalizeWord(raw);
      const valid = validity(p.playerId, categoryId);
      let outcome: AnswerOutcome;
      let points = 0;

      if (auto.status === 'empty') {
        outcome = 'empty';
      } else if (!valid) {
        outcome = 'invalid';
      } else {
        const sameCount = validGroups.get(categoryId)?.get(normalized)?.length ?? 1;
        const onlyValidPlayer = validCount.get(categoryId) === 1 && players.length >= 2;
        if (sameCount > 1) {
          outcome = 'duplicate';
          points = rules.duplicatePoints;
        } else if (onlyValidPlayer && rules.soloBonusEnabled) {
          outcome = 'solo';
          points = rules.soloPoints;
        } else {
          outcome = 'unique';
          points = rules.uniquePoints;
        }
      }
      if (!valid) allValid = false;
      categoryPoints += points;
      answers[categoryId] = { raw, normalized, auto, valid, outcome, points };
    }

    let stopAdjustment = 0;
    if (p.pressedStop) {
      if (allValid && rules.stopBonusEnabled) stopAdjustment = rules.stopBonusPoints;
      else if (!allValid && rules.stopPenaltyEnabled) stopAdjustment = -rules.stopPenaltyPoints;
    }

    return {
      playerId: p.playerId,
      answers,
      categoryPoints,
      stopAdjustment,
      total: categoryPoints + stopAdjustment,
    };
  });
}

/** Suma puntajes de ronda al acumulado. */
export function accumulateTotals(
  previous: Readonly<Record<string, number>>,
  scores: readonly PlayerRoundScore[],
): Record<string, number> {
  const next = { ...previous };
  for (const s of scores) next[s.playerId] = (next[s.playerId] ?? 0) + s.total;
  return next;
}

/** Ranking con empates (mismo puesto para el mismo puntaje), de mayor a menor. */
export function rankPlayers(
  totals: Readonly<Record<string, number>>,
): { playerId: string; score: number; rank: number }[] {
  const sorted = Object.entries(totals)
    .map(([playerId, score]) => ({ playerId, score }))
    .sort((a, b) => b.score - a.score || a.playerId.localeCompare(b.playerId));
  let rank = 0;
  let prev: number | null = null;
  return sorted.map((entry, i) => {
    if (prev === null || entry.score !== prev) rank = i + 1;
    prev = entry.score;
    return { ...entry, rank };
  });
}
