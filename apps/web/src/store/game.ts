import type {
  ChatMessage,
  GameOver,
  PlayerPublic,
  RoomPatch,
  RoomSnapshot,
  RoundResults,
  VoteState,
} from '@basta/shared';
import { create } from 'zustand';

export type ConnectionStatus = 'connecting' | 'online' | 'offline';

export interface FloatingReaction {
  id: number;
  playerId: string;
  emoji: string;
  /** Posición horizontal 0–100 (%). */
  x: number;
}

export interface LetterDraw {
  round: number;
  letter: string;
  sequence: string[];
}

interface GameState {
  connection: ConnectionStatus;
  snapshot: RoomSnapshot | null;
  /** Desfase reloj servidor − reloj cliente (ms). */
  clockOffset: number;
  /** Respuestas locales de la ronda en curso. */
  answers: Record<string, string>;
  draw: LetterDraw | null;
  stoppedBy: { by: string; graceEndsAt: number } | null;
  vote: VoteState | null;
  results: RoundResults | null;
  gameOver: GameOver | null;
  chat: ChatMessage[];
  reactions: FloatingReaction[];
  kicked: boolean;

  setConnection: (c: ConnectionStatus) => void;
  applyState: (s: RoomSnapshot) => void;
  applyPatch: (p: RoomPatch) => void;
  setDraw: (d: LetterDraw) => void;
  syncClock: (phaseEndsAt: number, remainingMs: number) => void;
  setStopped: (s: { by: string; graceEndsAt: number }) => void;
  setVote: (v: VoteState) => void;
  setResults: (r: RoundResults) => void;
  setGameOver: (g: GameOver) => void;
  addChat: (m: ChatMessage) => void;
  addReaction: (playerId: string, emoji: string) => void;
  removeReaction: (id: number) => void;
  setAnswer: (categoryId: string, value: string) => void;
  setKicked: () => void;
  reset: () => void;
}

const CHAT_MAX = 200;
let reactionSeq = 0;

const emptyRound = {
  draw: null,
  stoppedBy: null,
  vote: null,
  results: null,
} as const;

export const useGame = create<GameState>((set, get) => ({
  connection: 'connecting',
  snapshot: null,
  clockOffset: 0,
  answers: {},
  draw: null,
  stoppedBy: null,
  vote: null,
  results: null,
  gameOver: null,
  chat: [],
  reactions: [],
  kicked: false,

  setConnection: (connection) => set({ connection }),

  applyState: (s) => {
    const prev = get().snapshot;
    const sameRoom = prev?.code === s.code;
    const roundChanged = !sameRoom || prev.round !== s.round;
    const localEmpty = Object.values(get().answers).every((v) => v.trim() === '');
    const resetRound = roundChanged || s.phase === 'LOBBY' || s.phase === 'COUNTDOWN';
    set({
      snapshot: s,
      clockOffset: s.serverNow - Date.now(),
      answers: resetRound || localEmpty ? { ...s.myAnswers } : get().answers,
      ...(sameRoom ? {} : { chat: [], gameOver: null, reactions: [], ...emptyRound }),
      ...(s.phase === 'LOBBY' || s.phase === 'COUNTDOWN' ? { ...emptyRound, gameOver: null } : {}),
      ...(s.phase === 'PLAYING' ? { vote: null, results: null, stoppedBy: null } : {}),
      kicked: false,
    });
  },

  applyPatch: (p) => {
    const prev = get().snapshot;
    if (!prev) return;
    const next = { ...prev, ...p } as RoomSnapshot;
    const phaseChanged = p.phase !== undefined && p.phase !== prev.phase;
    set({
      snapshot: next,
      ...(p.serverNow !== undefined ? { clockOffset: p.serverNow - Date.now() } : {}),
      ...(p.round !== undefined && p.round !== prev.round ? { answers: {} } : {}),
      ...(phaseChanged && p.phase === 'PLAYING'
        ? { vote: null, results: null, stoppedBy: null }
        : {}),
      ...(phaseChanged && (p.phase === 'LOBBY' || p.phase === 'COUNTDOWN')
        ? { ...emptyRound, gameOver: null }
        : {}),
    });
  },

  setDraw: (draw) => set({ draw }),

  syncClock: (phaseEndsAt, remainingMs) =>
    set({ clockOffset: phaseEndsAt - remainingMs - Date.now() }),

  setStopped: (stoppedBy) => set({ stoppedBy }),
  setVote: (vote) => set({ vote }),
  setResults: (results) => set({ results }),
  setGameOver: (gameOver) => set({ gameOver }),

  addChat: (m) =>
    set((s) => ({ chat: [...s.chat.filter((c) => c.id !== m.id), m].slice(-CHAT_MAX) })),

  addReaction: (playerId, emoji) => {
    const id = ++reactionSeq;
    const x = 10 + Math.round(Math.random() * 80);
    set((s) => ({ reactions: [...s.reactions.slice(-20), { id, playerId, emoji, x }] }));
  },
  removeReaction: (id) => set((s) => ({ reactions: s.reactions.filter((r) => r.id !== id) })),

  setAnswer: (categoryId, value) =>
    set((s) => ({ answers: { ...s.answers, [categoryId]: value } })),

  setKicked: () => set({ kicked: true, snapshot: null }),

  reset: () =>
    set({
      snapshot: null,
      answers: {},
      chat: [],
      reactions: [],
      gameOver: null,
      kicked: false,
      ...emptyRound,
    }),
}));

// ---------- selectores / utilidades ----------

export function selectSelf(s: RoomSnapshot | null): PlayerPublic | undefined {
  return s?.players.find((p) => p.id === s.selfId);
}

export function serverNow(): number {
  return Date.now() + useGame.getState().clockOffset;
}
