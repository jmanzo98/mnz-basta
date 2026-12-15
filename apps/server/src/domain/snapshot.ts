import {
  autoValidateAnswers,
  groupAnswers,
  normalizeWord,
  tallyVotes,
  type AutoValidation,
  type PlayerPublic,
  type RoomSnapshot,
  type VoteEntry,
  type VoteState,
} from '@basta/shared';
import { voteKey, type PlayerState, type RoomState } from './types';

const ANSWER_PHASES = new Set(['PLAYING', 'STOP_GRACE', 'VALIDATING']);
const LETTER_PHASES = new Set([
  'PLAYING',
  'STOP_GRACE',
  'VALIDATING',
  'ROUND_RESULTS',
  'GAME_OVER',
]);

export const isFilled = (value: string | undefined): boolean => (value ?? '').trim().length > 0;

export const participants = (room: RoomState): PlayerState[] =>
  room.players.filter((p) => p.role === 'player' && !p.left);

export const alivePlayers = (room: RoomState): PlayerState[] => room.players.filter((p) => !p.left);

export function filledCount(room: RoomState, playerId: string): number {
  const answers = room.answers[playerId];
  if (!answers) return 0;
  return room.settings.categories.filter((c) => isFilled(answers[c.id])).length;
}

export function toPublicPlayer(room: RoomState, p: PlayerState): PlayerPublic {
  return {
    id: p.id,
    nickname: p.nickname,
    avatarId: p.avatarId,
    role: p.role,
    ready: p.id === room.hostId ? true : p.ready,
    connected: p.connected,
    isHost: p.id === room.hostId,
    score: room.totals[p.id] ?? 0,
    filledCount: ANSWER_PHASES.has(room.phase) ? filledCount(room, p.id) : 0,
    joinedAt: p.joinedAt,
    wins: room.wins[p.id] ?? 0,
    muted: room.muted.includes(p.id),
    wantsRematch: room.phase === 'GAME_OVER' && room.rematchVotes.includes(p.id),
  };
}

export function publicPlayers(room: RoomState): PlayerPublic[] {
  return room.players.map((p) => toPublicPlayer(room, p));
}

export function buildSnapshot(room: RoomState, viewerId: string, now: number): RoomSnapshot {
  const { password, ...settings } = room.settings;
  return {
    code: room.code,
    phase: room.phase,
    settings: { ...settings, hasPassword: password !== null },
    players: publicPlayers(room),
    hostId: room.hostId,
    selfId: viewerId,
    round: room.round,
    gamesPlayed: room.gamesPlayed,
    paused: room.paused,
    letter: LETTER_PHASES.has(room.phase) ? room.letter : null,
    usedLetters: room.usedLetters,
    phaseEndsAt: room.phaseEndsAt,
    myAnswers: ANSWER_PHASES.has(room.phase) ? { ...(room.answers[viewerId] ?? {}) } : {},
    serverNow: now,
  };
}

export interface InternalEntry {
  playerId: string;
  categoryId: string;
  answer: string;
  auto: AutoValidation;
  repeated: boolean;
  /** ¿Necesita voto? (las inválidas por letra o solo símbolos se descartan solas). */
  voteable: boolean;
}

/** Entradas de validación derivadas de las respuestas actuales (siempre recalculadas). */
export function buildEntries(room: RoomState): InternalEntry[] {
  const parts = participants(room);
  const catIds = room.settings.categories.map((c) => c.id);
  const inputs = parts.map((p) => ({ playerId: p.id, answers: room.answers[p.id] ?? {} }));
  const groups = groupAnswers(inputs, catIds);
  const entries: InternalEntry[] = [];

  for (const p of parts) {
    const filled: Record<string, string> = {};
    for (const id of catIds) filled[id] = room.answers[p.id]?.[id] ?? '';
    const autos = autoValidateAnswers(filled, room.letter ?? '');
    for (const categoryId of catIds) {
      const answer = filled[categoryId] ?? '';
      const auto = autos[categoryId];
      if (!auto || auto.status === 'empty') continue;
      const normalizedGroups = groups[categoryId] ?? {};
      const repeated = Object.values(normalizedGroups).some(
        (ids) => ids.length > 1 && ids.includes(p.id),
      );
      entries.push({
        playerId: p.id,
        categoryId,
        answer,
        auto,
        repeated,
        voteable: auto.status !== 'invalid' && !auto.reasons.includes('symbols_only'),
      });
    }
  }
  return entries;
}

/**
 * Lo que se vota: una respuesta de un jugador (votación abierta) o una palabra con todos los
 * que la escribieron (anónima). Los votos y el desempate se guardan por `key`.
 */
export interface VoteUnit {
  key: string;
  categoryId: string;
  /** Autores: uno en votación abierta; todos los que pusieron esa palabra en la anónima. */
  members: string[];
  answer: string;
  auto: AutoValidation;
  repeated: boolean;
  voteable: boolean;
}

const SEVERITY: Record<AutoValidation['status'], number> = {
  ok: 0,
  suspicious: 1,
  invalid: 2,
  empty: 3,
};

export function buildUnits(room: RoomState): VoteUnit[] {
  const entries = buildEntries(room);
  if (room.settings.voteMode !== 'anonymous') {
    return entries.map((e) => ({
      key: voteKey(e.playerId, e.categoryId),
      categoryId: e.categoryId,
      members: [e.playerId],
      answer: e.answer,
      auto: e.auto,
      repeated: e.repeated,
      voteable: e.voteable,
    }));
  }

  // Anónima: una unidad por (categoría, palabra normalizada). Mismo texto ⇒ misma validación
  // automática, salvo 'repetida entre categorías' (depende de cada jugador): se toma la menos severa.
  const groups = new Map<string, InternalEntry[]>();
  for (const e of entries) {
    const k = `g|${e.categoryId}|${normalizeWord(e.answer)}`;
    const list = groups.get(k);
    if (list) list.push(e);
    else groups.set(k, [e]);
  }
  const units: VoteUnit[] = [];
  for (const [key, list] of groups) {
    const least = list.reduce((a, b) =>
      SEVERITY[b.auto.status] < SEVERITY[a.auto.status] ? b : a,
    );
    // La escritura mostrada no depende de quién llegó primero (evita delatar por orden).
    const answer = [...list].map((e) => e.answer).sort((a, b) => a.localeCompare(b))[0] as string;
    units.push({
      key,
      categoryId: (list[0] as InternalEntry).categoryId,
      members: list.map((e) => e.playerId),
      answer,
      auto: least.auto,
      repeated: list.length > 1,
      voteable: least.voteable,
    });
  }
  return units;
}

export function buildVoteState(room: RoomState, viewerId: string): VoteState {
  const parts = participants(room);
  const anonymous = room.settings.voteMode === 'anonymous';
  const units = buildUnits(room);
  // Anónima: orden por palabra (no por jugador) para no delatar a nadie por la posición.
  if (anonymous) {
    units.sort((a, b) => normalizeWord(a.answer).localeCompare(normalizeWord(b.answer)));
  }
  const entries: VoteEntry[] = units.map((u) => {
    const votes = room.votes[u.key] ?? {};
    const eligible = parts.filter((p) => !u.members.includes(p.id)).map((p) => p.id);
    const tally = tallyVotes(votes, eligible);
    return {
      key: u.key,
      playerId: anonymous ? null : (u.members[0] as string),
      mine: u.members.includes(viewerId),
      categoryId: u.categoryId,
      answer: u.answer,
      auto: u.auto,
      repeated: u.repeated,
      up: tally.up,
      down: tally.down,
      outcome: tally.outcome,
      myVote: viewerId in votes ? (votes[viewerId] ?? null) : null,
    };
  });
  return {
    round: room.round,
    categories: room.settings.categories,
    entries,
    endsAt: room.phaseEndsAt ?? 0,
  };
}
