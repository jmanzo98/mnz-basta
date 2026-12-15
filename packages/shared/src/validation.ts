import { contentLength, hasContent, normalizeBase, normalizeWord, startsWithLetter } from './text';

export type AutoReason =
  | 'empty'
  | 'wrong_letter'
  | 'too_short'
  | 'symbols_only'
  | 'repeated_chars'
  | 'no_vowels'
  | 'stretched'
  | 'repeated_across_categories';

export type AutoStatus = 'empty' | 'invalid' | 'suspicious' | 'ok';

export interface AutoValidation {
  status: AutoStatus;
  reasons: AutoReason[];
}

export const MIN_ANSWER_LENGTH = 2;

const VOWEL = /[aeiouy]/;
const DIGIT = /\d/;
const STRETCHED = /(\p{L})\1\1/u;

/**
 * Validación automática previa a la votación, para todas las respuestas de un jugador.
 * - vacía → `empty`
 * - no es una palabra (`invalid`, no se vota): no empieza con la letra, solo la letra o
 *   un carácter, solo símbolos, o la misma letra repetida ("aaaa", "MM").
 * - dudosa (`suspicious`, se vota y sin mayoría a favor no cuenta): sin vocales
 *   ("Bcdf"), letras estiradas ("Annnna") o la misma palabra en varias categorías.
 */
export function autoValidateAnswers(
  answers: Readonly<Record<string, string>>,
  letter: string,
): Record<string, AutoValidation> {
  const counts = new Map<string, number>();
  for (const raw of Object.values(answers)) {
    if (!hasContent(raw)) continue;
    const key = normalizeWord(raw);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const result: Record<string, AutoValidation> = {};
  for (const [categoryId, raw] of Object.entries(answers)) {
    if (raw.trim() === '') {
      result[categoryId] = { status: 'empty', reasons: ['empty'] };
      continue;
    }
    const reasons: AutoReason[] = [];
    let invalid = false;
    if (!hasContent(raw)) {
      reasons.push('symbols_only');
      invalid = true;
    } else {
      if (!startsWithLetter(raw, letter)) {
        reasons.push('wrong_letter');
        invalid = true;
      }
      const compact = normalizeBase(raw).replace(/\s/g, '');
      if (contentLength(raw) < MIN_ANSWER_LENGTH) {
        reasons.push('too_short');
        invalid = true;
      } else if (new Set(compact).size === 1) {
        reasons.push('repeated_chars');
        invalid = true;
      } else {
        if (compact.length >= 3 && !DIGIT.test(compact) && !VOWEL.test(compact)) {
          reasons.push('no_vowels');
        }
        if (STRETCHED.test(compact)) reasons.push('stretched');
      }
      if ((counts.get(normalizeWord(raw)) ?? 0) > 1) reasons.push('repeated_across_categories');
    }
    result[categoryId] = {
      status: invalid ? 'invalid' : reasons.length > 0 ? 'suspicious' : 'ok',
      reasons,
    };
  }
  return result;
}
