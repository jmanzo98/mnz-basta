import { LETTERS } from '@basta/shared';
import { AnimatePresence, motion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { Stamp } from '../components/ui/Stamp';
import { useMediaQuery } from '../lib/hooks';
import { useT } from '../lib/i18n';
import { ease, spring } from '../lib/motion';
import { vibrate } from '../lib/sound';
import { useGame } from '../store/game';

const SPIN_MS = 2000;

/**
 * Sorteo de letra como tipos de imprenta: los tipos pasan por la ventana,
 * se frenan y el último cae con peso. Con movimiento reducido solo cambia la opacidad.
 */
export default function LetterDraw() {
  const t = useT();
  const snapshot = useGame((s) => s.snapshot);
  const draw = useGame((s) => s.draw);
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const target = draw?.letter ?? snapshot?.letter ?? null;
  const [shown, setShown] = useState<string>('?');
  const [spinning, setSpinning] = useState(true);
  const [stepMs, setStepMs] = useState(50);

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
        vibrate(25);
        return;
      }
      i = (i + 1) % pool.length;
      setShown(pool[i] ?? target);
      // Se frena: 50 ms al principio → 240 ms al final.
      const next = 50 + (elapsed / SPIN_MS) * 190;
      setStepMs(next);
      timer = setTimeout(step, next);
    };
    step();
    return () => clearTimeout(timer);
  }, [target, draw, reduced]);

  const slide = Math.min(0.2, (stepMs / 1000) * 0.85);

  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-7 px-4 text-center">
      <p className="label-caps">{t('game.round', { n: snapshot?.round ?? 1 })}</p>
      <div className="relative">
        <div
          className="relative flex h-56 w-48 items-center justify-center overflow-hidden rounded-[18px] border-[3px] border-text bg-surface shadow-press sm:h-64 sm:w-56"
          data-testid="draw-box"
        >
          {/* guías de la ventana del componedor */}
          <span aria-hidden className="absolute inset-x-0 top-6 h-0.5 bg-rule" />
          <span aria-hidden className="absolute inset-x-0 bottom-6 h-0.5 bg-rule" />
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={`${shown}-${spinning}`}
              initial={reduced ? { opacity: 0 } : { y: '-110%' }}
              animate={reduced ? { opacity: 1 } : { y: 0 }}
              exit={reduced ? { opacity: 0 } : { y: '110%' }}
              transition={spinning ? { duration: slide, ease: 'linear' } : spring}
              className={`text-letter font-display font-extrabold ${spinning ? 'text-text/35' : 'text-brand'}`}
              data-testid="draw-letter"
              data-spinning={spinning}
              aria-hidden
            >
              {shown}
            </motion.span>
          </AnimatePresence>
        </div>
        {!spinning && (
          <div className="absolute -bottom-5 -right-8">
            <Stamp tone="ink" delay={0.12}>
              {t('game.letterStamp')}
            </Stamp>
          </div>
        )}
      </div>
      <motion.p
        aria-live="assertive"
        className="font-display text-xl font-extrabold"
        initial={false}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, ease }}
      >
        {spinning ? t('game.drawing') : t('game.letterIs', { letter: shown })}
      </motion.p>
    </main>
  );
}
