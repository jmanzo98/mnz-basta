import { useEffect, useState } from 'react';
import { useMediaQuery } from '../lib/hooks';

interface Props {
  from: number;
  to: number;
  durationMs?: number;
  testId?: string;
  className?: string;
}

/** Conteo animado de un valor numérico (respeta prefers-reduced-motion). */
export function CountUp({ from, to, durationMs = 1100, testId, className }: Props) {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [value, setValue] = useState(reduced ? to : from);

  useEffect(() => {
    if (reduced || from === to) {
      setValue(to);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      setValue(Math.round(from + (to - from) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [from, to, durationMs, reduced]);

  return (
    <span className={className} data-testid={testId} data-final={to}>
      {value}
    </span>
  );
}
