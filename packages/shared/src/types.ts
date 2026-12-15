import type { AvatarId, Letter, ReactionEmoji } from './constants';
import type { Category, RoomSettings } from './schemas';
import type { PlayerRoundScore } from './scoring';
import type { RoomPhase } from './stateMachine';
import type { AutoValidation } from './validation';
import type { VoteOutcome } from './voting';

export type PlayerRole = 'player' | 'spectator';

export interface PlayerPublic {
  id: string;
  nickname: string;
  avatarId: AvatarId;
  role: PlayerRole;
  ready: boolean;
  connected: boolean;
  isHost: boolean;
  score: number;
  /** Categorías llenadas en la ronda en curso (sin revelar contenido). */
  filledCount: number;
  joinedAt: number;
  /** Partidas ganadas en esta sala (marcador de la mesa). */
  wins: number;
  /** El anfitrión lo silenció: no puede escribir en el chat ni reaccionar. */
  muted: boolean;
  /** Pidió revancha en la pantalla final. */
  wantsRematch: boolean;
}

export interface RoomSnapshot {
  code: string;
  phase: RoomPhase;
  settings: Omit<RoomSettings, 'password'> & { hasPassword: boolean };
  players: PlayerPublic[];
  hostId: string;
  /** Id del jugador que recibe el snapshot. */
  selfId: string;
  round: number;
  /** Partidas ya terminadas en esta sala. */
  gamesPlayed: number;
  /** El anfitrión pausó la pantalla de resultados: no avanza sola hasta que reanude. */
  paused: boolean;
  letter: Letter | null;
  usedLetters: Letter[];
  /** Marca de tiempo (ms epoch, reloj del servidor) en que termina la fase actual, si aplica. */
  phaseEndsAt: number | null;
  /** Solo para el propio jugador: sus respuestas guardadas en la ronda en curso. */
  myAnswers: Record<string, string>;
  serverNow: number;
}

export type RoomPatch = Partial<Omit<RoomSnapshot, 'code' | 'selfId'>>;

export interface PublicRoomInfo {
  code: string;
  name: string;
  players: number;
  maxPlayers: number;
  phase: RoomPhase;
  hasPassword: boolean;
  categories: number;
  rounds: number | null;
}

/** Una respuesta en la fase de validación. */
export interface VoteEntry {
  /**
   * Unidad de voto (opaca). Votación abierta: una por jugador y categoría; anónima: una por
   * palabra y categoría (las repetidas se juntan). Es lo que se envía en `vote:cast`.
   */
  key: string;
  /** Autor. `null` en votación anónima: el servidor no lo envía hasta los resultados. */
  playerId: string | null;
  /** ¿La escribió quien recibe el estado? (no puede votarla) */
  mine: boolean;
  categoryId: string;
  answer: string;
  auto: AutoValidation;
  repeated: boolean;
  up: number;
  down: number;
  outcome: VoteOutcome;
  /** Voto del propio jugador (si ya votó). */
  myVote: boolean | null;
}

export interface VoteState {
  round: number;
  categories: Category[];
  entries: VoteEntry[];
  endsAt: number;
}

export interface RoundResults {
  round: number;
  letter: Letter;
  scores: PlayerRoundScore[];
  totals: Record<string, number>;
  stoppedBy: string | null;
}

export interface GameStats {
  bestAnswers: { playerId: string; categoryId: string; answer: string; points: number }[];
  mostUnique: { playerId: string; count: number } | null;
  mostStops: { playerId: string; count: number } | null;
}

export interface GameOver {
  ranking: { playerId: string; score: number; rank: number }[];
  stats: GameStats;
}

export interface ChatMessage {
  id: string;
  kind: 'user' | 'system';
  playerId: string | null;
  nickname: string | null;
  text: string;
  at: number;
}

export interface ReactionEvent {
  playerId: string;
  emoji: ReactionEmoji;
}
