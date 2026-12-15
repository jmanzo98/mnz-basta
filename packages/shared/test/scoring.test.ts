import { describe, expect, it } from 'vitest';
import {
  accumulateTotals,
  DEFAULT_SCORING_RULES,
  groupAnswers,
  isAnswerValid,
  rankPlayers,
  scoreRound,
  type RoundPlayerInput,
  type ScoringRules,
} from '../src';

const rules = (o: Partial<ScoringRules> = {}): ScoringRules => ({ ...DEFAULT_SCORING_RULES, ...o });
const cats = ['animal', 'color'];
const p = (
  playerId: string,
  answers: Record<string, string>,
  pressedStop = false,
): RoundPlayerInput => ({ playerId, answers, pressedStop });

const score = (
  players: RoundPlayerInput[],
  r = rules(),
  verdicts?: Record<string, Record<string, boolean>>,
) =>
  scoreRound({
    letter: 'M',
    categoryIds: cats,
    players,
    rules: r,
    ...(verdicts ? { verdicts } : {}),
  });

describe('scoreRound', () => {
  it('única → 10, repetida → 5, vacía/inválida → 0 (sin bonus)', () => {
    const r = rules({ soloBonusEnabled: false });
    const [a, b, c] = score(
      [
        p('a', { animal: 'Mono', color: 'Morado' }),
        p('b', { animal: 'Mono', color: 'Marrón' }),
        p('c', { animal: '', color: 'Perro' }),
      ],
      r,
    );
    expect(a?.answers.animal?.outcome).toBe('duplicate');
    expect(a?.answers.animal?.points).toBe(5);
    expect(a?.answers.color?.points).toBe(10);
    expect(b?.categoryPoints).toBe(15);
    expect(c?.answers.animal?.outcome).toBe('empty');
    expect(c?.answers.color?.outcome).toBe('invalid');
    expect(c?.total).toBe(0);
  });

  it('repetidas con distinta tilde, mayúscula, espacios y artículo', () => {
    const r = rules({ soloBonusEnabled: false });
    const out = score(
      [
        p('a', { animal: 'MÁQUINA', color: 'Marrón' }),
        p('b', { animal: '  la   maquina ', color: 'marron' }),
      ],
      r,
    );
    for (const s of out) {
      expect(s.answers.animal?.outcome).toBe('duplicate');
      expect(s.answers.color?.outcome).toBe('duplicate');
      expect(s.total).toBe(10);
    }
  });

  it('bonus de único jugador válido → 20', () => {
    const [a, b] = score([
      p('a', { animal: 'Mono', color: 'Morado' }),
      p('b', { animal: 'Perro', color: 'Morado' }),
    ]);
    expect(a?.answers.animal).toMatchObject({ outcome: 'solo', points: 20 });
    expect(b?.answers.animal?.outcome).toBe('invalid');
    expect(a?.answers.color?.outcome).toBe('duplicate');
  });

  it('el bonus único no aplica con un solo jugador en la ronda', () => {
    const [a] = score([p('a', { animal: 'Mono', color: 'Morado' })]);
    expect(a?.answers.animal?.outcome).toBe('unique');
    expect(a?.total).toBe(20);
  });

  it('un único válido sin bonus activado vale 10', () => {
    const [a] = score(
      [p('a', { animal: 'Mono', color: '' }), p('b', { animal: 'Perro', color: '' })],
      rules({ soloBonusEnabled: false }),
    );
    expect(a?.answers.animal).toMatchObject({ outcome: 'unique', points: 10 });
  });

  it('una respuesta rechazada no cuenta como duplicado de una válida', () => {
    const [a, b, c] = score(
      [
        p('a', { animal: 'Mono', color: '' }),
        p('b', { animal: 'Mono', color: '' }),
        p('c', { animal: 'Mono', color: '' }),
      ],
      rules({ soloBonusEnabled: false }),
      { c: { animal: false } },
    );
    expect(a?.answers.animal?.outcome).toBe('duplicate');
    expect(b?.answers.animal?.outcome).toBe('duplicate');
    expect(c?.answers.animal?.outcome).toBe('invalid');
  });

  it('el veredicto negativo invalida y deja al otro como único válido', () => {
    const [a, b] = score(
      [p('a', { animal: 'Mono', color: '' }), p('b', { animal: 'Mono', color: '' })],
      rules(),
      { b: { animal: false } },
    );
    expect(a?.answers.animal).toMatchObject({ outcome: 'solo', points: 20 });
    expect(b?.answers.animal).toMatchObject({ outcome: 'invalid', points: 0 });
  });

  it('solo símbolos nunca puntúa', () => {
    const [a] = score([p('a', { animal: '??', color: '' }), p('b', { animal: '', color: '' })]);
    expect(a?.answers.animal?.outcome).toBe('invalid');
  });

  it('sospechosas puntúan salvo que la votación las rechace', () => {
    const base = [p('a', { animal: 'Mrtl', color: '' }), p('b', { animal: '', color: '' })];
    expect(score(base)[0]?.answers.animal?.valid).toBe(true);
    expect(score(base, rules(), { a: { animal: false } })[0]?.answers.animal?.valid).toBe(false);
  });

  it('solo la letra nunca puntúa, aunque nadie la objete', () => {
    const base = [p('a', { animal: 'M', color: '' }), p('b', { animal: '', color: '' })];
    expect(score(base)[0]?.answers.animal?.valid).toBe(false);
    expect(score(base, rules(), { a: { animal: true } })[0]?.answers.animal?.valid).toBe(false);
  });

  describe('BASTA', () => {
    const allValid = { animal: 'Mono', color: 'Morado' };
    it('+5 si todas válidas', () => {
      const [a] = score([p('a', allValid, true), p('b', { animal: '', color: '' })]);
      expect(a?.stopAdjustment).toBe(5);
      expect(a?.total).toBe((a?.categoryPoints ?? 0) + 5);
    });
    it('−10 si alguna inválida o vacía', () => {
      const [a] = score([p('a', { animal: 'Mono', color: '' }, true), p('b', allValid)]);
      expect(a?.stopAdjustment).toBe(-10);
    });
    it('respeta los interruptores', () => {
      const off = rules({ stopBonusEnabled: false, stopPenaltyEnabled: false });
      expect(score([p('a', allValid, true), p('b', allValid)], off)[0]?.stopAdjustment).toBe(0);
      expect(
        score([p('a', { animal: '', color: '' }, true), p('b', allValid)], off)[0]?.stopAdjustment,
      ).toBe(0);
    });
    it('quien no presionó BASTA no recibe ajuste', () => {
      expect(score([p('a', allValid), p('b', allValid)])[0]?.stopAdjustment).toBe(0);
    });
    it('el veredicto de votación afecta al bonus', () => {
      const [a] = score([p('a', allValid, true), p('b', allValid)], rules(), {
        a: { color: false },
      });
      expect(a?.stopAdjustment).toBe(-10);
    });
  });

  it('reglas configurables', () => {
    const [a] = score(
      [p('a', { animal: 'Mono', color: 'Morado' }), p('b', { animal: 'Mono', color: 'Perro' })],
      rules({ uniquePoints: 100, duplicatePoints: 1, soloPoints: 50 }),
    );
    expect(a?.answers.animal?.points).toBe(1);
    expect(a?.answers.color?.points).toBe(50);
  });

  it('sin categorías, BASTA cuenta como inválido', () => {
    const [a] = scoreRound({
      letter: 'M',
      categoryIds: [],
      players: [p('a', {}, true)],
      rules: rules(),
    });
    expect(a?.stopAdjustment).toBe(-10);
  });
});

describe('isAnswerValid', () => {
  it('combina estado automático y veredicto', () => {
    expect(isAnswerValid({ status: 'ok', reasons: [] }, undefined)).toBe(true);
    expect(isAnswerValid({ status: 'ok', reasons: [] }, false)).toBe(false);
    expect(isAnswerValid({ status: 'invalid', reasons: ['wrong_letter'] }, true)).toBe(false);
    expect(isAnswerValid({ status: 'empty', reasons: ['empty'] }, true)).toBe(false);
  });
});

describe('groupAnswers', () => {
  it('agrupa respuestas no vacías por forma normalizada', () => {
    const g = groupAnswers(
      [p('a', { animal: 'Mono' }), p('b', { animal: 'el mono' }), p('c', { animal: '' })],
      ['animal'],
    );
    expect(g.animal).toEqual({ mono: ['a', 'b'] });
  });
});

describe('acumulado y ranking', () => {
  it('accumulateTotals suma sin mutar', () => {
    const prev = { a: 10 };
    const next = accumulateTotals(prev, [
      { playerId: 'a', answers: {}, categoryPoints: 5, stopAdjustment: 0, total: 5 },
      { playerId: 'b', answers: {}, categoryPoints: 7, stopAdjustment: 0, total: 7 },
    ]);
    expect(next).toEqual({ a: 15, b: 7 });
    expect(prev).toEqual({ a: 10 });
  });
  it('rankPlayers maneja empates', () => {
    expect(rankPlayers({ a: 10, b: 30, c: 30, d: 5 })).toEqual([
      { playerId: 'b', score: 30, rank: 1 },
      { playerId: 'c', score: 30, rank: 1 },
      { playerId: 'a', score: 10, rank: 3 },
      { playerId: 'd', score: 5, rank: 4 },
    ]);
  });
});
