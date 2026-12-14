import { contentLength, hasContent, normalizeWord, startsWithLetter } from './text';

export type AutoReason =
  'empty' | 'wrong_letter' | 'too_short' | 'symbols_only' | 'repeated_across_categories';

export type AutoStatus = 'empty' | 'invalid' | 'suspicious' | 'ok';

export interface AutoValidation {
  status: AutoStatus;
  reasons: AutoReason[];
}

export const MIN_ANSWER_LENGTH = 2;

/**
 * Validación automática previa a la votación, para todas las respuestas de un jugador.
 * - vacía → `empty`
 * - no empieza con la letra → `invalid`
 * - muy corta, solo símbolos o la misma palabra en varias categorías → `suspicious`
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
    } else {
      if (!startsWithLetter(raw, letter)) {
        reasons.push('wrong_letter');
        invalid = true;
      }
      if (contentLength(raw) < MIN_ANSWER_LENGTH) reasons.push('too_short');
      if ((counts.get(normalizeWord(raw)) ?? 0) > 1) reasons.push('repeated_across_categories');
    }
    result[categoryId] = {
      status: invalid ? 'invalid' : reasons.length > 0 ? 'suspicious' : 'ok',
      reasons,
    };
  }
  return result;
}
