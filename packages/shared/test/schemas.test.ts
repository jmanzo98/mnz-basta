import { describe, expect, it } from 'vitest';
import {
  applySettingsPatch,
  CATEGORY_GROUPS,
  ChatSendPayload,
  fail,
  getPredefinedCategory,
  GuestProfileSchema,
  makeDefaultSettings,
  ok,
  PREDEFINED_CATEGORIES,
  ReactionSendPayload,
  RoomCodeSchema,
  RoomCreatePayload,
  RoomJoinPayload,
  RoomLeavePayload,
  RoomSettingsPatchSchema,
  RoomSettingsSchema,
  RoundUpdateAnswersPayload,
  SavedCategorySetSchema,
  VoteCastPayload,
} from '../src';

const guest = {
  guestId: 'guest-12345678',
  nickname: ' <b>Ana</b> ',
  avatarId: 'zorro',
};

describe('banco de categorías', () => {
  it('tiene 60+ categorías únicas en los 10 grupos', () => {
    expect(PREDEFINED_CATEGORIES.length).toBeGreaterThanOrEqual(60);
    expect(new Set(PREDEFINED_CATEGORIES.map((c) => c.id)).size).toBe(PREDEFINED_CATEGORIES.length);
    for (const g of CATEGORY_GROUPS) {
      expect(PREDEFINED_CATEGORIES.some((c) => c.group === g)).toBe(true);
    }
    expect(getPredefinedCategory('animal')?.es).toBe('Animal');
    expect(getPredefinedCategory('nope')).toBeUndefined();
  });
  it('todas caben en el límite de 30 caracteres', () => {
    for (const c of PREDEFINED_CATEGORIES) {
      expect(c.es.length).toBeLessThanOrEqual(30);
      expect(c.en.length).toBeLessThanOrEqual(30);
    }
  });
});

describe('RoomSettingsSchema', () => {
  it('la configuración por defecto es válida', () => {
    const s = makeDefaultSettings();
    expect(RoomSettingsSchema.safeParse(s).success).toBe(true);
    expect(s.categories.length).toBeGreaterThanOrEqual(3);
  });
  it('rechaza valores fuera de rango', () => {
    const base = makeDefaultSettings();
    const bad = [
      { maxPlayers: 1 },
      { maxPlayers: 13 },
      { roundSeconds: 10 },
      { roundSeconds: 301 },
      { voteSeconds: 5 },
      { end: { mode: 'rounds', rounds: 27 } },
      { end: { mode: 'rounds', rounds: 0 } },
      { letters: [] },
      { letters: ['A', 'A'] },
      { categories: base.categories.slice(0, 2) },
      { categories: [...base.categories, ...base.categories] },
      { password: 'abc' },
    ];
    for (const o of bad) {
      expect(RoomSettingsSchema.safeParse({ ...base, ...o }).success, JSON.stringify(o)).toBe(
        false,
      );
    }
  });
  it('acepta sin límite de tiempo y modo puntos', () => {
    expect(() =>
      makeDefaultSettings({ roundSeconds: null, end: { mode: 'points', targetPoints: 200 } }),
    ).not.toThrow();
  });
  it('rechaza más rondas que letras habilitadas', () => {
    expect(() =>
      makeDefaultSettings({ letters: ['A', 'B'], end: { mode: 'rounds', rounds: 3 } }),
    ).toThrow();
  });
  it('limita categorías personalizadas a 30 caracteres y sanea HTML', () => {
    const base = makeDefaultSettings();
    const long = { id: 'c1', label: 'x'.repeat(31), custom: true };
    expect(
      RoomSettingsSchema.safeParse({ ...base, categories: [...base.categories, long] }).success,
    ).toBe(false);
    const html = { id: 'c2', label: '<i>Mi</i> cosa', custom: true };
    const parsed = RoomSettingsSchema.parse({ ...base, categories: [...base.categories, html] });
    expect(parsed.categories.at(-1)?.label).toBe('Mi cosa');
  });
  it('applySettingsPatch revalida el conjunto', () => {
    const base = makeDefaultSettings();
    expect(applySettingsPatch(base, { maxPlayers: 4 }).success).toBe(true);
    expect(applySettingsPatch(base, { letters: ['A'] }).success).toBe(false);
    expect(RoomSettingsPatchSchema.safeParse({ maxPlayers: 99 }).success).toBe(false);
    expect(RoomSettingsPatchSchema.safeParse({}).success).toBe(true);
  });
  it('sets guardados exigen 3–15 categorías', () => {
    const base = makeDefaultSettings();
    expect(
      SavedCategorySetSchema.safeParse({ name: 'Mi set', categories: base.categories }).success,
    ).toBe(true);
    expect(
      SavedCategorySetSchema.safeParse({ name: 'Mi set', categories: base.categories.slice(0, 1) })
        .success,
    ).toBe(false);
  });
});

describe('payloads', () => {
  it('perfil de invitado: sanea apodo y valida avatar', () => {
    expect(GuestProfileSchema.parse(guest).nickname).toBe('Ana');
    expect(GuestProfileSchema.safeParse({ ...guest, nickname: '<>' }).success).toBe(false);
    expect(GuestProfileSchema.safeParse({ ...guest, guestId: 'a b' }).success).toBe(false);
    expect(GuestProfileSchema.safeParse({ ...guest, avatarId: 'dragon' }).success).toBe(false);
    expect(GuestProfileSchema.safeParse({ ...guest, avatarId: 'robot' }).success).toBe(true);
  });
  it('código de sala: normaliza y rechaza caracteres ambiguos', () => {
    expect(RoomCodeSchema.parse(' abc234 ')).toBe('ABC234');
    expect(RoomCodeSchema.safeParse('ABC23').success).toBe(false);
    expect(RoomCodeSchema.safeParse('ABC0O1').success).toBe(false);
  });
  it('room:create / room:join', () => {
    expect(RoomCreatePayload.safeParse({ guest, settings: makeDefaultSettings() }).success).toBe(
      true,
    );
    expect(RoomCreatePayload.safeParse({ guest }).success).toBe(false);
    expect(RoomJoinPayload.safeParse({ guest, code: 'abc234' }).success).toBe(true);
    expect(RoomJoinPayload.safeParse({ guest, code: 'zz' }).success).toBe(false);
  });
  it('payloads vacíos son estrictos', () => {
    expect(RoomLeavePayload.safeParse({}).success).toBe(true);
    expect(RoomLeavePayload.safeParse({ extra: 1 }).success).toBe(false);
  });
  it('round:updateAnswers limita longitud', () => {
    expect(RoundUpdateAnswersPayload.safeParse({ round: 1, answers: { a: 'ok' } }).success).toBe(
      true,
    );
    expect(
      RoundUpdateAnswersPayload.safeParse({ round: 1, answers: { a: 'x'.repeat(61) } }).success,
    ).toBe(false);
    expect(RoundUpdateAnswersPayload.safeParse({ round: 0, answers: {} }).success).toBe(false);
  });
  it('vote, chat y reacciones', () => {
    const vote = { targetPlayerId: 'p', categoryId: 'c' };
    expect(VoteCastPayload.safeParse({ ...vote, approve: true }).success).toBe(true);
    expect(VoteCastPayload.safeParse({ ...vote, approve: 'si' }).success).toBe(false);
    expect(ChatSendPayload.parse({ text: ' <b>hola</b> ' }).text).toBe('hola');
    expect(ChatSendPayload.safeParse({ text: 'x'.repeat(201) }).success).toBe(false);
    expect(ChatSendPayload.safeParse({ text: '<br>' }).success).toBe(false);
    expect(ReactionSendPayload.safeParse({ emoji: '🔥' }).success).toBe(true);
    expect(ReactionSendPayload.safeParse({ emoji: '💩' }).success).toBe(false);
  });
});

describe('acks', () => {
  it('ok / fail', () => {
    expect(ok(1)).toEqual({ ok: true, data: 1 });
    expect(fail('NOT_HOST', 'x')).toEqual({ ok: false, code: 'NOT_HOST', message: 'x' });
  });
});

describe('modo de votación', () => {
  it('sin voteMode (cliente anterior) se asume votación abierta', () => {
    const legacy: Record<string, unknown> = { ...makeDefaultSettings() };
    delete legacy.voteMode;
    expect(RoomSettingsSchema.parse(legacy).voteMode).toBe('open');
  });

  it('acepta anónima y rechaza otros valores', () => {
    expect(makeDefaultSettings({ voteMode: 'anonymous' }).voteMode).toBe('anonymous');
    expect(RoomSettingsPatchSchema.safeParse({ voteMode: 'secret' }).success).toBe(false);
  });

  it('un parche sin voteMode no lo toca', () => {
    const cur = makeDefaultSettings({ voteMode: 'anonymous' });
    const r = applySettingsPatch(cur, { roundSeconds: 60 });
    expect(r.success && r.data.voteMode).toBe('anonymous');
  });

  it('vote:cast acepta key, o jugador + categoría, y rechaza ninguno', () => {
    expect(VoteCastPayload.safeParse({ key: 'g|animal|zapato', approve: true }).success).toBe(true);
    expect(
      VoteCastPayload.safeParse({ targetPlayerId: 'p1', categoryId: 'animal', approve: false })
        .success,
    ).toBe(true);
    expect(VoteCastPayload.safeParse({ approve: true }).success).toBe(false);
    expect(VoteCastPayload.safeParse({ targetPlayerId: 'p1', approve: true }).success).toBe(false);
  });
});
