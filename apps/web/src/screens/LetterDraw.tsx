import { LETTERS } from '@basta/shared';
import { useEffect, useState } from 'react';
import { useMediaQuery } from '../lib/hooks';
import { useT } from '../lib/i18n';
import { useGame } from '../store/game';

const SPIN_MS = 2000;

/** Ruleta de letras (~2 s) que termina en la letra sorteada. */
export default function LetterDraw() {
  const t = useT();
  const snapshot = useGame((s) => s.snapshot);
  const draw = useGame((s) => s.draw);
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const target = draw?.letter ?? snapshot?.letter ?? null;
  const [shown, setShown] = useState<string>('?');
  const [spinning, setSpinning] = useState(true);

  useEffect(() => {
    if (!target) return;
    if (reduced) {
      setShown(target);
      setSpinning(false);
      return;
    }
    const pool = draw?.sequence?.length ? draw.sequence : [...LETTERS];
    const startedAt = performance.now();
    let timer: ReturnType<typeof setTimeout>;
    let i = Math.floor(Math.random() * pool.length);
    setSpinning(true);
    const step = () => {
      const elapsed = performance.now() - startedAt;
      if (elapsed >= SPIN_MS) {
        setShown(target);
        setSpinning(false);
        return;
      }
      i = (i + 1) % pool.length;
      setShown(pool[i] ?? target);
      // La ruleta se frena: 50 ms al principio → 220 ms al final.
      timer = setTimeout(step, 50 + (elapsed / SPIN_MS) * 170);
    };
    step();
    return () => clearTimeout(timer);
  }, [target, draw, reduced]);

  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-6 px-4 text-center">
      <p className="text-sm uppercase tracking-widest text-muted">
        {t('game.round', { n: snapshot?.round ?? 1 })}
      </p>
      <div
        className="flex h-56 w-56 items-center justify-center rounded-[2.5rem] border border-border bg-surface shadow-soft"
        data-testid="draw-box"
      >
        <span
          className={`font-display text-[9rem] font-bold leading-none ${spinning ? 'text-muted' : 'text-accent'}`}
          data-testid="draw-letter"
          data-spinning={spinning}
          aria-hidden
        >
          {shown}
        </span>
      </div>
      <p aria-live="assertive" className="text-lg font-medium">
        {spinning ? t('game.drawing') : t('game.letterIs', { letter: shown })}
      </p>
    </main>
  );
}
