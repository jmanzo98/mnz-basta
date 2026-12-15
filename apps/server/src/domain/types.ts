import type {
  AvatarId,
  ChatMessage,
  Letter,
  RoomPhase,
  RoomSettings,
  RoundResults,
} from '@basta/shared';

export interface PlayerState {
  /** Igual al guestId: la sesión está ligada al invitado. */
  id: string;
  nickname: string;
  avatarId: AvatarId;
  role: 'player' | 'spectator';
  ready: boolean;
  connected: boolean;
  disconnectedAt: number | null;
  joinedAt: number;
  /** Salió (o expiró su reconexión) durante una partida; se conserva para el puntaje. */
  left: boolean;
}

/** Estado de sala 100 % serializable (JSON) para poder guardarlo en Redis. */
export interface RoomState {
  code: string;
  settings: RoomSettings;
  phase: RoomPhase;
  hostId: string;
  players: PlayerState[];
  round: number;
  letter: Letter | null;
  usedLetters: Letter[];
  phaseStartedAt: number;
  phaseEndsAt: number | null;
  /** playerId → categoryId → respuesta (solo de la ronda en curso). */
  answers: Record<string, Record<string, string>>;
  stoppedBy: string | null;
  /** `${playerId}|${categoryId}` → voterId → aprobó. */
  votes: Record<string, Record<string, boolean>>;
  overrides: Record<string, boolean>;
  totals: Record<string, number>;
  history: RoundResults[];
  chat: ChatMessage[];
  kicked: string[];
  /** Silenciados por el anfitrión (sin chat ni reacciones). */
  muted: string[];
  /** Quienes pidieron revancha en la pantalla final. */
  rematchVotes: string[];
  /** playerId → partidas ganadas en esta sala. */
  wins: Record<string, number>;
  gamesPlayed: number;
  /** Resultados en pausa (sin temporizador) hasta que el anfitrión reanude o avance. */
  paused: boolean;
  createdAt: number;
}

export const voteKey = (playerId: string, categoryId: string): string =>
  `${playerId}|${categoryId}`;
