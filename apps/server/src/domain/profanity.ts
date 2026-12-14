import { stripAccents } from '@basta/shared';

/** Lista básica (es/en) a modo de filtro ligero; el anfitrión puede desactivarlo. */
const WORDS = [
  'mierda',
  'puta',
  'puto',
  'pendejo',
  'pendeja',
  'cabron',
  'cabrona',
  'verga',
  'coño',
  'carajo',
  'joder',
  'marica',
  'maricon',
  'culero',
  'chingar',
  'chingada',
  'idiota',
  'imbecil',
  'estupido',
  'fuck',
  'shit',
  'bitch',
  'asshole',
  'bastard',
  'dick',
  'cunt',
];

const PATTERN = new RegExp(`\\b(${WORDS.join('|')})\\b`, 'gi');

export function maskProfanity(text: string): string {
  // Se compara sin tildes pero se enmascara sobre el texto original (misma longitud).
  const folded = stripAccents(text);
  if (folded.length !== text.length) return text.replace(PATTERN, (m) => '*'.repeat(m.length));
  let out = text;
  for (const m of folded.matchAll(PATTERN)) {
    const start = m.index ?? 0;
    out = out.slice(0, start) + '*'.repeat(m[0].length) + out.slice(start + m[0].length);
  }
  return out;
}
