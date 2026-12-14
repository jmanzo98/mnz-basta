import { LETTERS, type Letter } from './constants';

/** Letras habilitadas que aún no han salido (conserva el orden del alfabeto). */
export function availableLetters(enabled: readonly Letter[], used: readonly Letter[]): Letter[] {
  const usedSet = new Set<Letter>(used);
  const enabledSet = new Set<Letter>(enabled);
  return LETTERS.filter((l) => enabledSet.has(l) && !usedSet.has(l));
}

/** Sortea una letra sin repetición. `rng` debe devolver un valor en [0, 1). */
export function drawLetter(
  enabled: readonly Letter[],
  used: readonly Letter[],
  rng: () => number = Math.random,
): Letter | null {
  const pool = availableLetters(enabled, used);
  if (pool.length === 0) return null;
  const idx = Math.min(Math.floor(rng() * pool.length), pool.length - 1);
  return pool[idx] ?? null;
}
