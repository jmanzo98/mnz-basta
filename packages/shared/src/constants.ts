/** Alfabeto habilitable. La "Ñ" es una letra propia, ubicada tras la N. */
export const LETTERS = [
  'A',
  'B',
  'C',
  'D',
  'E',
  'F',
  'G',
  'H',
  'I',
  'J',
  'K',
  'L',
  'M',
  'N',
  'Ñ',
  'O',
  'P',
  'Q',
  'R',
  'S',
  'T',
  'U',
  'V',
  'W',
  'X',
  'Y',
  'Z',
] as const;

export type Letter = (typeof LETTERS)[number];

/** Letras que el preset "Sin difíciles" deshabilita. */
export const HARD_LETTERS: readonly Letter[] = ['K', 'Ñ', 'Q', 'W', 'X', 'Y', 'Z'];

export const EASY_LETTERS: readonly Letter[] = LETTERS.filter((l) => !HARD_LETTERS.includes(l));

export const LIMITS = {
  players: { min: 2, max: 12 },
  spectatorsMax: 50,
  rounds: { min: 1, max: 26 },
  targetPoints: { min: 50, max: 2000 },
  roundSeconds: { min: 30, max: 300 },
  voteSeconds: { min: 15, max: 90 },
  categories: { min: 3, max: 15 },
  roomNameMax: 40,
  nicknameMax: 20,
  customCategoryMax: 30,
  answerMax: 60,
  chatMax: 200,
  passwordMin: 4,
  passwordMax: 32,
  roomCodeLength: 6,
} as const;

export const TIMING = {
  /** Cuenta regresiva previa a cada ronda (s). */
  countdownSeconds: 3,
  /** Duración de la animación de la ruleta (ms). */
  letterDrawMs: 2000,
  /** Gracia tras BASTA (s). */
  stopGraceSeconds: 3,
  /** Tolerancia de recepción de respuestas tras cerrar la ronda (ms). */
  answerToleranceMs: 500,
  /** Ventana de reconexión (ms). */
  reconnectWindowMs: 60_000,
  /** Debounce de autoguardado en cliente (ms). */
  autosaveMs: 2000,
} as const;

/** Alfabeto del código de sala: sin caracteres ambiguos (0/O, 1/I/L). */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';

export const REACTION_EMOJIS = ['👏', '😂', '😮', '🔥', '👍', '👎', '❤️', '🤔'] as const;
export type ReactionEmoji = (typeof REACTION_EMOJIS)[number];

/** Avatares ilustrados disponibles (coinciden con /avatars/avatars.json del cliente). */
export const AVATAR_IDS = [
  'zorro',
  'gato',
  'panda',
  'rana',
  'buho',
  'conejo',
  'oso',
  'pinguino',
  'mapache',
  'pulpo',
  'dinosaurio',
  'unicornio',
  'perro',
  'tortuga',
  'robot',
  'fantasmita',
] as const;
export type AvatarId = (typeof AVATAR_IDS)[number];
export const DEFAULT_AVATAR_ID: AvatarId = 'zorro';
