import { describe, expect, it } from 'vitest';
import {
  contentLength,
  hasContent,
  normalizeBase,
  normalizeWord,
  sanitizeText,
  startsWithLetter,
  stripAccents,
} from '../src';

describe('stripAccents', () => {
  it('quita tildes y diéresis y pasa a minúsculas', () => {
    expect(stripAccents('ÁÉÍÓÚ Pingüino')).toBe('aeiou pinguino');
  });
  it('conserva la ñ como letra propia (precompuesta y descompuesta)', () => {
    expect(stripAccents('ÑANDÚ')).toBe('ñandu');
    expect(stripAccents('ñandu')).toBe('ñandu');
  });
});

describe('normalizeWord', () => {
  it('colapsa espacios y recorta', () => {
    expect(normalizeWord('  Santa    Rosa ')).toBe('santa rosa');
  });
  it('elimina artículos iniciales el/la/los/las', () => {
    for (const a of ['El', 'LA', 'los', 'Las']) expect(normalizeWord(`${a} Perro`)).toBe('perro');
  });
  it('no elimina el artículo si es la única palabra', () => {
    expect(normalizeWord('La')).toBe('la');
  });
  it('no elimina prefijos que no son artículos', () => {
    expect(normalizeWord('Elefante')).toBe('elefante');
    expect(normalizeWord('Lagarto')).toBe('lagarto');
  });
  it('ignora puntuación y apóstrofes', () => {
    expect(normalizeWord("D'Artagnan!")).toBe('dartagnan');
    expect(normalizeWord('santa-fe')).toBe('santa fe');
  });
  it('iguala distinta tilde y mayúscula', () => {
    expect(normalizeWord('CAFÉ')).toBe(normalizeWord('cafe'));
  });
  it('distingue n de ñ', () => {
    expect(normalizeWord('año')).not.toBe(normalizeWord('ano'));
  });
});

describe('startsWithLetter', () => {
  it('ignora tildes y mayúsculas', () => {
    expect(startsWithLetter('Árbol', 'A')).toBe(true);
    expect(startsWithLetter('árbol', 'a')).toBe(true);
  });
  it('trata la Ñ como letra propia', () => {
    expect(startsWithLetter('Ñandú', 'Ñ')).toBe(true);
    expect(startsWithLetter('Ñandú', 'N')).toBe(false);
    expect(startsWithLetter('Nutria', 'Ñ')).toBe(false);
  });
  it('acepta con o sin artículo inicial', () => {
    expect(startsWithLetter('El Salvador', 'S')).toBe(true);
    expect(startsWithLetter('El Salvador', 'E')).toBe(true);
    expect(startsWithLetter('El Salvador', 'P')).toBe(false);
  });
  it('rechaza letra vacía', () => {
    expect(startsWithLetter('hola', '  ')).toBe(false);
  });
});

describe('contenido', () => {
  it('hasContent / contentLength', () => {
    expect(hasContent('!!!')).toBe(false);
    expect(hasContent('a')).toBe(true);
    expect(contentLength('a - b')).toBe(2);
    expect(contentLength('?!')).toBe(0);
  });
  it('normalizeBase no quita artículos', () => {
    expect(normalizeBase('La casa')).toBe('la casa');
  });
});

describe('sanitizeText', () => {
  it('elimina HTML y caracteres de control', () => {
    expect(sanitizeText('<b>Hola</b>\u0000 mundo')).toBe('Hola mundo');
    expect(sanitizeText('<script>alert(1)</script>x')).toBe('alert(1)x');
    expect(sanitizeText('a < b > c')).toBe('a c');
  });
  it('colapsa espacios', () => {
    expect(sanitizeText('  a \n\t b  ')).toBe('a b');
  });
});
