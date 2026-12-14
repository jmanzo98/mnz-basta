import { describe, expect, it } from 'vitest';
import {
  availableLetters,
  drawLetter,
  EASY_LETTERS,
  HARD_LETTERS,
  LETTERS,
  type Letter,
} from '../src';

describe('letras', () => {
  it('el alfabeto incluye Ñ tras N (27 letras)', () => {
    expect(LETTERS).toHaveLength(27);
    expect(LETTERS.indexOf('Ñ')).toBe(LETTERS.indexOf('N') + 1);
  });
  it('preset "sin difíciles"', () => {
    expect(HARD_LETTERS).toEqual(['K', 'Ñ', 'Q', 'W', 'X', 'Y', 'Z']);
    expect(EASY_LETTERS).toHaveLength(20);
    expect(EASY_LETTERS).not.toContain('Ñ');
  });
  it('availableLetters excluye usadas y no habilitadas', () => {
    expect(availableLetters(['A', 'B', 'C'], ['B'])).toEqual(['A', 'C']);
  });
  it('drawLetter respeta rng y límites', () => {
    expect(drawLetter(['A', 'B', 'C'], [], () => 0)).toBe('A');
    expect(drawLetter(['A', 'B', 'C'], [], () => 0.999999)).toBe('C');
    expect(drawLetter(['A', 'B', 'C'], [], () => 1)).toBe('C');
  });
  it('drawLetter devuelve null si no quedan letras', () => {
    expect(drawLetter(['A'], ['A'])).toBeNull();
    expect(drawLetter([], [])).toBeNull();
  });
  it('nunca repite una letra en una partida completa', () => {
    const enabled: Letter[] = [...LETTERS];
    const used: Letter[] = [];
    for (let i = 0; i < enabled.length; i++) {
      const l = drawLetter(enabled, used);
      expect(l).not.toBeNull();
      expect(used).not.toContain(l);
      used.push(l as Letter);
    }
    expect(drawLetter(enabled, used)).toBeNull();
    expect(new Set(used).size).toBe(enabled.length);
  });
});
