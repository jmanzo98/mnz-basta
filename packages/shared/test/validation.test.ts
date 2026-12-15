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
  it('solo símbolos → invalid', () => {
    expect(autoValidateAnswers({ a: '???' }, 'M').a).toEqual({
      status: 'invalid',
      reasons: ['symbols_only'],
    });
  });
  it('solo la letra (o un carácter) → invalid, no se vota', () => {
    expect(autoValidateAnswers({ a: 'M' }, 'M').a).toEqual({
      status: 'invalid',
      reasons: ['too_short'],
    });
    expect(autoValidateAnswers({ a: ' m. ' }, 'M').a?.status).toBe('invalid');
  });
  it('la misma letra repetida → invalid', () => {
    for (const a of ['MM', 'mmmm', 'M m m', 'Mmmmm']) {
      expect(autoValidateAnswers({ a }, 'M').a).toEqual({
        status: 'invalid',
        reasons: ['repeated_chars'],
      });
    }
  });
  it('sin vocales → dudosa (salvo con números)', () => {
    expect(autoValidateAnswers({ a: 'Mrtl' }, 'M').a).toEqual({
      status: 'suspicious',
      reasons: ['no_vowels'],
    });
    expect(autoValidateAnswers({ a: 'MX5' }, 'M').a?.status).toBe('ok');
    expect(autoValidateAnswers({ a: 'Myrtle' }, 'M').a?.status).toBe('ok'); // la y cuenta
    expect(autoValidateAnswers({ a: 'Ñandú' }, 'Ñ').a?.status).toBe('ok');
  });
  it('letras estiradas → dudosa', () => {
    expect(autoValidateAnswers({ a: 'Mooono' }, 'M').a?.reasons).toEqual(['stretched']);
    expect(autoValidateAnswers({ a: 'Mississippi' }, 'M').a?.status).toBe('ok');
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
  it('una dudosa sin votos o empatada no cuenta, salvo que el anfitrión la apruebe', () => {
    expect(finalizeVerdict({ up: 0, down: 0, outcome: 'tie' }, undefined, false)).toBe(false);
    expect(finalizeVerdict({ up: 1, down: 1, outcome: 'tie' }, undefined, false)).toBe(false);
    expect(finalizeVerdict({ up: 1, down: 1, outcome: 'tie' }, true, false)).toBe(true);
    expect(finalizeVerdict({ up: 2, down: 0, outcome: 'valid' }, undefined, false)).toBe(true);
  });
});
