import type { z } from 'zod';
import type {
  ChatMessage,
  GameOver,
  ReactionEvent,
  RoomPatch,
  RoomSnapshot,
  RoundResults,
  VoteState,
} from './types';
import type {
  ChatSendPayload,
  GameEndPayload,
  GameLobbyPayload,
  GameRematchPayload,
  GameStartPayload,
  HostKickPayload,
  HostMutePayload,
  HostTransferPayload,
  PlayerReadyPayload,
  ReactionSendPayload,
  RoomCreatePayload,
  RoomJoinPayload,
  RoomLeavePayload,
  RoomUpdateSettingsPayload,
  RoundPausePayload,
  RoundStopPayload,
  RoundUpdateAnswersPayload,
  VoteCastPayload,
  VoteHostOverridePayload,
} from './schemas';

export const ERROR_CODES = [
  'VALIDATION',
  'RATE_LIMITED',
  'ROOM_NOT_FOUND',
  'ROOM_FULL',
  'WRONG_PASSWORD',
  'NOT_IN_ROOM',
  'NOT_HOST',
  'INVALID_PHASE',
  'NOT_ENOUGH_PLAYERS',
  'NOT_ALL_FILLED',
  'KICKED',
  'MUTED',
  'NOT_A_PLAYER',
  'INTERNAL',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export type AckOk<T> = { ok: true; data: T };
export type AckErr = { ok: false; code: ErrorCode; message: string };
export type Ack<T = undefined> = AckOk<T> | AckErr;

export type Handler<P, R = undefined> = (payload: P, ack: (res: Ack<R>) => void) => void;

export interface JoinResult {
  snapshot: RoomSnapshot;
}

export interface ClientToServerEvents {
  'room:create': Handler<z.input<typeof RoomCreatePayload>, JoinResult>;
  'room:join': Handler<z.input<typeof RoomJoinPayload>, JoinResult>;
  'room:leave': Handler<z.input<typeof RoomLeavePayload>>;
  'room:updateSettings': Handler<z.input<typeof RoomUpdateSettingsPayload>>;
  'player:ready': Handler<z.input<typeof PlayerReadyPayload>>;
  'game:start': Handler<z.input<typeof GameStartPayload>>;
  /** Solo anfitrión: termina la partida en curso (podio si ya hubo rondas, si no vuelve al lobby). */
  'game:end': Handler<z.input<typeof GameEndPayload>>;
  /** Pantalla final: cualquier jugador pide revancha; si todos la piden, arranca sola. */
  'game:rematch': Handler<z.input<typeof GameRematchPayload>>;
  /** Pantalla final, solo anfitrión: vuelve a la sala de espera (para cambiar reglas). */
  'game:lobby': Handler<z.input<typeof GameLobbyPayload>>;
  'round:updateAnswers': Handler<z.input<typeof RoundUpdateAnswersPayload>>;
  'round:stop': Handler<z.input<typeof RoundStopPayload>>;
  'round:pause': Handler<z.input<typeof RoundPausePayload>>;
  'vote:cast': Handler<z.input<typeof VoteCastPayload>>;
  'vote:hostOverride': Handler<z.input<typeof VoteHostOverridePayload>>;
  'chat:send': Handler<z.input<typeof ChatSendPayload>>;
  'reaction:send': Handler<z.input<typeof ReactionSendPayload>>;
  'host:kick': Handler<z.input<typeof HostKickPayload>>;
  'host:transfer': Handler<z.input<typeof HostTransferPayload>>;
  'host:mute': Handler<z.input<typeof HostMutePayload>>;
}

export interface ServerToClientEvents {
  'room:state': (snapshot: RoomSnapshot) => void;
  'room:patch': (patch: RoomPatch) => void;
  'round:letter': (data: { round: number; letter: string; sequence: string[] }) => void;
  'round:tick': (data: { remainingMs: number; phaseEndsAt: number }) => void;
  'round:stopped': (data: { by: string; graceEndsAt: number }) => void;
  'vote:state': (state: VoteState) => void;
  'round:results': (results: RoundResults) => void;
  'game:over': (data: GameOver) => void;
  'chat:message': (message: ChatMessage) => void;
  'room:reaction': (reaction: ReactionEvent) => void;
  error: (data: { code: ErrorCode; message: string }) => void;
}

/** Datos del socket establecidos en el handshake (sesión ligada al guestId). */
export interface SocketAuth {
  guestId: string;
}

export const ok = <T>(data: T): AckOk<T> => ({ ok: true, data });
export const fail = (code: ErrorCode, message: string): AckErr => ({ ok: false, code, message });
