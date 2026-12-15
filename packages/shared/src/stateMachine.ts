export const ROOM_PHASES = [
  'LOBBY',
  'COUNTDOWN',
  'LETTER_DRAW',
  'PLAYING',
  'STOP_GRACE',
  'VALIDATING',
  'ROUND_RESULTS',
  'GAME_OVER',
] as const;
export type RoomPhase = (typeof ROOM_PHASES)[number];

export type RoomEvent =
  | 'START_GAME'
  | 'COUNTDOWN_DONE'
  | 'LETTER_DRAWN'
  | 'STOP_PRESSED'
  | 'TIME_UP'
  | 'GRACE_DONE'
  | 'VALIDATION_DONE'
  | 'NEXT_ROUND'
  | 'FINISH'
  | 'REMATCH'
  | 'ABORT'
  /** El anfitrión termina la partida antes de tiempo: podio con las rondas ya cerradas. */
  | 'END_EARLY';

type Table = Record<RoomPhase, Partial<Record<RoomEvent, RoomPhase>>>;

/**
 * LOBBY → COUNTDOWN → LETTER_DRAW → PLAYING → STOP_GRACE → VALIDATING → ROUND_RESULTS
 * → (COUNTDOWN | GAME_OVER). `ABORT` devuelve a LOBBY (p. ej. quedan <2 jugadores).
 * `END_EARLY` salta al podio desde cualquier fase de juego (lo decide el anfitrión).
 */
export const TRANSITIONS: Table = {
  LOBBY: { START_GAME: 'COUNTDOWN' },
  COUNTDOWN: { COUNTDOWN_DONE: 'LETTER_DRAW', ABORT: 'LOBBY', END_EARLY: 'GAME_OVER' },
  LETTER_DRAW: { LETTER_DRAWN: 'PLAYING', ABORT: 'LOBBY', END_EARLY: 'GAME_OVER' },
  PLAYING: {
    STOP_PRESSED: 'STOP_GRACE',
    TIME_UP: 'VALIDATING',
    ABORT: 'LOBBY',
    END_EARLY: 'GAME_OVER',
  },
  STOP_GRACE: { GRACE_DONE: 'VALIDATING', ABORT: 'LOBBY', END_EARLY: 'GAME_OVER' },
  VALIDATING: { VALIDATION_DONE: 'ROUND_RESULTS', ABORT: 'LOBBY', END_EARLY: 'GAME_OVER' },
  ROUND_RESULTS: {
    NEXT_ROUND: 'COUNTDOWN',
    FINISH: 'GAME_OVER',
    ABORT: 'LOBBY',
    END_EARLY: 'GAME_OVER',
  },
  GAME_OVER: { REMATCH: 'LOBBY' },
};

export class InvalidTransitionError extends Error {
  constructor(
    public readonly phase: RoomPhase,
    public readonly event: RoomEvent,
  ) {
    super(`Transición inválida: ${event} desde ${phase}`);
    this.name = 'InvalidTransitionError';
  }
}

export function canTransition(phase: RoomPhase, event: RoomEvent): boolean {
  return TRANSITIONS[phase][event] !== undefined;
}

export function transition(phase: RoomPhase, event: RoomEvent): RoomPhase {
  const next = TRANSITIONS[phase][event];
  if (next === undefined) throw new InvalidTransitionError(phase, event);
  return next;
}

export type GameEndMode =
  { mode: 'rounds'; rounds: number } | { mode: 'points'; targetPoints: number };

/** Tras los resultados: ¿sigue otra ronda o termina la partida? */
export function nextAfterResults(
  end: GameEndMode,
  roundsPlayed: number,
  totals: Readonly<Record<string, number>>,
  lettersLeft: number,
): 'NEXT_ROUND' | 'FINISH' {
  if (lettersLeft <= 0) return 'FINISH';
  if (end.mode === 'rounds') return roundsPlayed >= end.rounds ? 'FINISH' : 'NEXT_ROUND';
  const best = Math.max(0, ...Object.values(totals));
  return best >= end.targetPoints ? 'FINISH' : 'NEXT_ROUND';
}
