import { useEffect, useState } from 'react';
import { serverNow } from '../store/game';

/** Segundos restantes (redondeo hacia arriba) hasta `endsAt` (reloj del servidor). */
export function useCountdown(endsAt: number | null | undefined): number | null {
  const compute = () =>
    endsAt == null ? null : Math.max(0, Math.ceil((endsAt - serverNow()) / 1000));
  const [value, setValue] = useState<number | null>(compute);
  useEffect(() => {
    setValue(compute());
    if (endsAt == null) return;
    const id = setInterval(() => setValue(compute()), 250);
    return () => clearInterval(id);
  }, [endsAt]);
  return value;
}

export function useMediaQuery(query: string): boolean {
  const get = () => typeof matchMedia === 'function' && matchMedia(query).matches;
  const [match, setMatch] = useState(get);
  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const m = matchMedia(query);
    const on = () => setMatch(m.matches);
    on();
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, [query]);
  return match;
}
