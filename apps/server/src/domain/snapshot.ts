import {
  autoValidateAnswers,
  groupAnswers,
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

export function buildVoteState(room: RoomState, viewerId: string): VoteState {
  const parts = participants(room);
  const entries: VoteEntry[] = buildEntries(room).map((e) => {
    const key = voteKey(e.playerId, e.categoryId);
    const votes = room.votes[key] ?? {};
    const eligible = parts.filter((p) => p.id !== e.playerId).map((p) => p.id);
    const tally = tallyVotes(votes, eligible);
    return {
      playerId: e.playerId,
      categoryId: e.categoryId,
      answer: e.answer,
      auto: e.auto,
      repeated: e.repeated,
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
