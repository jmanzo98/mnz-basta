import { describe, expect, it } from 'vitest';
import { autoValidateAnswers, finalizeVerdict, tallyVotes } from '../src';

describe('autoValidateAnswers', () => {
  it('vacía → empty', () => {
    const r = autoValidateAnswers({ a: '   ' }, 'M');
    expect(r.a).toEqual({ status: 'empty', reasons: ['empty'] });
  });
  it('válida → ok', () => {
    expect(autoValidateAnswers({ a: 'Mono' }, 'M').a?.status).toBe('ok');
  });
  it('letra incorrecta → invalid', () => {
    const r = autoValidateAnswers({ a: 'Perro' }, 'M');
    expect(r.a).toEqual({ status: 'invalid', reasons: ['wrong_letter'] });
  });
  it('solo símbolos → sospechosa', () => {
    expect(autoValidateAnswers({ a: '???' }, 'M').a).toEqual({
      status: 'suspicious',
      reasons: ['symbols_only'],
    });
  });
  it('menos de 2 caracteres → sospechosa', () => {
    expect(autoValidateAnswers({ a: 'M' }, 'M').a).toEqual({
      status: 'suspicious',
      reasons: ['too_short'],
    });
  });
  it('misma palabra en varias categorías → sospechosa (normalizada)', () => {
    const r = autoValidateAnswers({ a: 'Mamá', b: 'mama', c: 'Mono' }, 'M');
    expect(r.a?.reasons).toContain('repeated_across_categories');
    expect(r.b?.status).toBe('suspicious');
    expect(r.c?.status).toBe('ok');
  });
  it('letra incorrecta y corta acumula razones pero queda invalid', () => {
    const r = autoValidateAnswers({ a: 'x' }, 'M');
    expect(r.a?.status).toBe('invalid');
    expect(r.a?.reasons).toEqual(['wrong_letter', 'too_short']);
  });
});

describe('tallyVotes', () => {
  const voters = ['b', 'c', 'd'];
  it('mayoría 👍 → valid', () => {
    expect(tallyVotes({ b: true, c: true, d: false }, voters)).toEqual({
      up: 2,
      down: 1,
      outcome: 'valid',
    });
  });
  it('mayoría 👎 → invalid', () => {
    expect(tallyVotes({ b: false, c: false, d: true }, voters).outcome).toBe('invalid');
  });
  it('empate → tie', () => {
    expect(tallyVotes({ b: true, c: false }, voters).outcome).toBe('tie');
  });
  it('sin votos → tie', () => {
    expect(tallyVotes({}, voters)).toEqual({ up: 0, down: 0, outcome: 'tie' });
  });
  it('ignora votos de no elegibles (p. ej. el autor)', () => {
    expect(tallyVotes({ a: true, b: false }, voters)).toEqual({
      up: 0,
      down: 1,
      outcome: 'invalid',
    });
  });
});

describe('finalizeVerdict', () => {
  it('sigue a la mayoría', () => {
    expect(finalizeVerdict({ up: 2, down: 1, outcome: 'valid' }, false)).toBe(true);
    expect(finalizeVerdict({ up: 0, down: 1, outcome: 'invalid' }, true)).toBe(false);
  });
  it('en empate decide el anfitrión', () => {
    const tie = { up: 1, down: 1, outcome: 'tie' as const };
    expect(finalizeVerdict(tie, false)).toBe(false);
    expect(finalizeVerdict(tie, true)).toBe(true);
  });
  it('empate sin decisión → válida', () => {
    expect(finalizeVerdict({ up: 0, down: 0, outcome: 'tie' })).toBe(true);
  });
});
