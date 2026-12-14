import { describe, expect, it } from 'vitest';
import { ERROR_CODES } from '@basta/shared';
import { en, es } from './locales';
import { translate } from './i18n';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('i18n', () => {
  it('es y en tienen las mismas claves y placeholders', () => {
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
    for (const k of Object.keys(es) as (keyof typeof es)[]) {
      expect(placeholders(en[k]), k).toEqual(placeholders(es[k]));
    }
  });

  it('hay mensaje para cada código de error del servidor', () => {
    for (const code of ERROR_CODES) expect(es[`err.${code}` as keyof typeof es], code).toBeTruthy();
  });

  it('translate interpola, cae a español y al fallback', () => {
    expect(translate('game.round', { n: 3 }, undefined, 'en')).toBe('Round 3');
    expect(translate('game.round', { n: 3 }, undefined, 'es')).toBe('Ronda 3');
    expect(translate('no.existe', undefined, 'fallback', 'en')).toBe('fallback');
  });
});
