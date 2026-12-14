const PLACEHOLDER = '\uE000';
const COMBINING_MARKS = /[\u0300-\u036f]/g;
const LEADING_ARTICLE = /^(el|la|los|las)\s+(?=\S)/;
const HAS_CONTENT = /[\p{L}\p{N}]/u;

/** Minúsculas y sin tildes/diéresis; la "ñ" se conserva como letra propia. */
export function stripAccents(input: string): string {
  return input
    .normalize('NFC')
    .toLowerCase()
    .replace(/ñ/g, PLACEHOLDER)
    .normalize('NFD')
    .replace(COMBINING_MARKS, '')
    .replace(new RegExp(PLACEHOLDER, 'g'), 'ñ');
}

/** Normalización base: sin tildes, sin puntuación, espacios colapsados. */
export function normalizeBase(input: string): string {
  return stripAccents(input)
    .replace(/['’`´]/g, '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Forma canónica para comparar respuestas: base + sin artículo inicial (el/la/los/las). */
export function normalizeWord(input: string): string {
  return normalizeBase(input).replace(LEADING_ARTICLE, '');
}

/** ¿Contiene al menos una letra o dígito? */
export function hasContent(input: string): boolean {
  return HAS_CONTENT.test(input);
}

/** Cantidad de letras/dígitos (ignora espacios y símbolos). */
export function contentLength(input: string): number {
  let n = 0;
  for (const ch of input) if (HAS_CONTENT.test(ch)) n++;
  return n;
}

/**
 * ¿La respuesta empieza con la letra? Ignora tildes y mayúsculas; "ñ" ≠ "n".
 * Se acepta tanto con como sin el artículo inicial ("El Salvador" cuenta para E y para S).
 */
export function startsWithLetter(answer: string, letter: string): boolean {
  const l = stripAccents(letter.trim());
  if (l.length === 0) return false;
  return normalizeBase(answer).startsWith(l) || normalizeWord(answer).startsWith(l);
}

/** Elimina HTML, caracteres de control y espacios sobrantes. */
export function sanitizeText(input: string): string {
  return (
    input
      .replace(/<[^>]*>?/g, '')
      .replace(/[<>]/g, '')
      // eslint-disable-next-line no-control-regex
      .replace(/[\u0000-\u001f\u007f]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}
