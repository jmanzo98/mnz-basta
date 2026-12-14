export type VoteOutcome = 'valid' | 'invalid' | 'tie';

export interface VoteTally {
  up: number;
  down: number;
  outcome: VoteOutcome;
}

/**
 * Cuenta los votos de una respuesta. Solo votan los jugadores elegibles
 * (el autor nunca vota su propia respuesta). Mayoría de 👎 → inválida; empate (incl. sin votos) → tie.
 */
export function tallyVotes(
  votes: Readonly<Record<string, boolean>>,
  eligibleVoterIds: readonly string[],
): VoteTally {
  const eligible = new Set(eligibleVoterIds);
  let up = 0;
  let down = 0;
  for (const [voterId, approve] of Object.entries(votes)) {
    if (!eligible.has(voterId)) continue;
    if (approve) up++;
    else down++;
  }
  const outcome: VoteOutcome = down > up ? 'invalid' : up > down ? 'valid' : 'tie';
  return { up, down, outcome };
}

/** Decisión final: en empate decide el anfitrión; sin decisión del anfitrión, se da por válida. */
export function finalizeVerdict(tally: VoteTally, hostOverride?: boolean): boolean {
  if (tally.outcome === 'tie') return hostOverride ?? true;
  return tally.outcome === 'valid';
}
