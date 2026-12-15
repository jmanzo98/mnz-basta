import { z } from 'zod';
import { AVATAR_IDS, LETTERS, LIMITS, REACTION_EMOJIS, ROOM_CODE_ALPHABET } from './constants';
import { DEFAULT_CATEGORY_IDS, getPredefinedCategory } from './categories';
import { DEFAULT_SCORING_RULES } from './scoring';
import { sanitizeText } from './text';

const cleanString = (min: number, max: number) =>
  z.string().transform(sanitizeText).pipe(z.string().min(min).max(max));

export const LetterSchema = z.enum(LETTERS);

export const GuestIdSchema = z
  .string()
  .min(8)
  .max(64)
  .regex(/^[\w-]+$/);

export const AvatarIdSchema = z.enum(AVATAR_IDS);

export const GuestProfileSchema = z.object({
  guestId: GuestIdSchema,
  nickname: cleanString(1, LIMITS.nicknameMax),
  avatarId: AvatarIdSchema,
});
export type GuestProfile = z.infer<typeof GuestProfileSchema>;

export const RoomCodeSchema = z
  .string()
  .transform((s) => s.trim().toUpperCase())
  .pipe(
    z
      .string()
      .length(LIMITS.roomCodeLength)
      .refine((s) => [...s].every((ch) => ROOM_CODE_ALPHABET.includes(ch)), 'Código inválido'),
  );

export const CategorySchema = z.object({
  id: z.string().min(1).max(64),
  label: cleanString(1, LIMITS.customCategoryMax),
  custom: z.boolean(),
});
export type Category = z.infer<typeof CategorySchema>;

export const ScoringRulesSchema = z.object({
  uniquePoints: z.number().int().min(0).max(100),
  duplicatePoints: z.number().int().min(0).max(100),
  soloBonusEnabled: z.boolean(),
  soloPoints: z.number().int().min(0).max(200),
  stopBonusEnabled: z.boolean(),
  stopBonusPoints: z.number().int().min(0).max(100),
  stopPenaltyEnabled: z.boolean(),
  stopPenaltyPoints: z.number().int().min(0).max(100),
});

export const EndConditionSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('rounds'),
    rounds: z.number().int().min(LIMITS.rounds.min).max(LIMITS.rounds.max),
  }),
  z.object({
    mode: z.literal('points'),
    targetPoints: z.number().int().min(LIMITS.targetPoints.min).max(LIMITS.targetPoints.max),
  }),
]);

/** Cómo se revisan las respuestas: con el autor a la vista, o anónimas (cada palabra una sola vez). */
export const VOTE_MODES = ['open', 'anonymous'] as const;
export type VoteMode = (typeof VOTE_MODES)[number];

const settingsShape = {
  name: cleanString(1, LIMITS.roomNameMax),
  visibility: z.enum(['public', 'private']),
  password: z.string().min(LIMITS.passwordMin).max(LIMITS.passwordMax).nullable(),
  maxPlayers: z.number().int().min(LIMITS.players.min).max(LIMITS.players.max),
  maxSpectators: z.number().int().min(0).max(LIMITS.spectatorsMax),
  end: EndConditionSchema,
  /** `null` = sin límite (solo BASTA). */
  roundSeconds: z
    .number()
    .int()
    .min(LIMITS.roundSeconds.min)
    .max(LIMITS.roundSeconds.max)
    .nullable(),
  voteSeconds: z.number().int().min(LIMITS.voteSeconds.min).max(LIMITS.voteSeconds.max),
  letters: z
    .array(LetterSchema)
    .min(1)
    .refine((a) => new Set(a).size === a.length, 'Letras duplicadas'),
  categories: z
    .array(CategorySchema)
    .min(LIMITS.categories.min)
    .max(LIMITS.categories.max)
    .refine((a) => new Set(a.map((c) => c.id)).size === a.length, 'Categorías duplicadas'),
  scoring: ScoringRulesSchema,
  profanityFilter: z.boolean(),
  voteMode: z.enum(VOTE_MODES),
};

export const RoomSettingsSchema = z
  // Clientes anteriores no envían voteMode: se asume el modo de siempre.
  .object({ ...settingsShape, voteMode: z.enum(VOTE_MODES).default('open') })
  .refine((s) => s.end.mode !== 'rounds' || s.end.rounds <= s.letters.length, {
    message: 'Hay más rondas que letras habilitadas',
    path: ['end'],
  });
export type RoomSettings = z.infer<typeof RoomSettingsSchema>;

/** Cambios parciales (el anfitrión). La coherencia final se revalida sobre la configuración fusionada. */
export const RoomSettingsPatchSchema = z.object(settingsShape).partial();
export type RoomSettingsPatch = z.infer<typeof RoomSettingsPatchSchema>;

export const SavedCategorySetSchema = z.object({
  name: cleanString(1, 40),
  categories: z.array(CategorySchema).min(LIMITS.categories.min).max(LIMITS.categories.max),
});
export type SavedCategorySet = z.infer<typeof SavedCategorySetSchema>;

export function makeDefaultSettings(overrides: RoomSettingsPatch = {}): RoomSettings {
  const base: RoomSettings = {
    name: 'Sala de Basta',
    visibility: 'public',
    password: null,
    maxPlayers: 8,
    maxSpectators: 10,
    end: { mode: 'rounds', rounds: 5 },
    roundSeconds: 90,
    voteSeconds: 45,
    letters: [...LETTERS],
    categories: DEFAULT_CATEGORY_IDS.map((id) => ({
      id,
      label: getPredefinedCategory(id)?.es ?? id,
      custom: false,
    })),
    scoring: { ...DEFAULT_SCORING_RULES },
    profanityFilter: true,
    voteMode: 'open',
  };
  return RoomSettingsSchema.parse({ ...base, ...overrides });
}

/** Aplica un parche y revalida la coherencia global. */
export function applySettingsPatch(current: RoomSettings, patch: RoomSettingsPatch) {
  return RoomSettingsSchema.safeParse({ ...current, ...patch });
}

// ---------- Payloads cliente → servidor ----------

const PlayerIdSchema = z.string().min(1).max(64);
const CategoryIdSchema = z.string().min(1).max(64);

export const RoomCreatePayload = z.object({
  guest: GuestProfileSchema,
  settings: RoomSettingsSchema,
});
export const RoomJoinPayload = z.object({
  guest: GuestProfileSchema,
  code: RoomCodeSchema,
  password: z.string().max(LIMITS.passwordMax).optional(),
});
export const RoomLeavePayload = z.object({}).strict();
export const RoomUpdateSettingsPayload = z.object({ settings: RoomSettingsPatchSchema });
export const PlayerReadyPayload = z.object({ ready: z.boolean() });
export const GameStartPayload = z.object({}).strict();
export const GameEndPayload = z.object({}).strict();
/** Pide (o retira) la revancha en la pantalla final. */
export const GameRematchPayload = z.object({ want: z.boolean() });
/** Solo anfitrión: vuelve a la sala de espera en lugar de arrancar otra partida. */
export const GameLobbyPayload = z.object({}).strict();
export const RoundUpdateAnswersPayload = z.object({
  round: z.number().int().min(1).max(LIMITS.rounds.max),
  answers: z.record(CategoryIdSchema, z.string().max(LIMITS.answerMax)),
});
export const RoundStopPayload = z.object({}).strict();
/** Solo anfitrión: pausa o reanuda el avance automático de los resultados. */
export const RoundPausePayload = z.object({ paused: z.boolean() });
/**
 * Se vota por `key` (la unidad de voto que llegó en `vote:state`). `targetPlayerId` +
 * `categoryId` se mantienen por compatibilidad con clientes anteriores (solo votación abierta).
 */
export const VoteCastPayload = z
  .object({
    key: z.string().min(1).max(200).optional(),
    targetPlayerId: PlayerIdSchema.optional(),
    categoryId: CategoryIdSchema.optional(),
    approve: z.boolean(),
  })
  .refine((p) => p.key !== undefined || (p.targetPlayerId && p.categoryId), {
    message: 'Falta la respuesta a votar',
  });
export const VoteHostOverridePayload = VoteCastPayload;
export const ChatSendPayload = z.object({ text: cleanString(1, LIMITS.chatMax) });
export const ReactionSendPayload = z.object({ emoji: z.enum(REACTION_EMOJIS) });
export const HostKickPayload = z.object({ playerId: PlayerIdSchema });
export const HostTransferPayload = z.object({ playerId: PlayerIdSchema });
export const HostMutePayload = z.object({ playerId: PlayerIdSchema, muted: z.boolean() });
