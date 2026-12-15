import { AnimatePresence, motion } from 'framer-motion';
import { useCountdown } from '../lib/hooks';
import { useT } from '../lib/i18n';
import { spring } from '../lib/motion';
import { useGame } from '../store/game';

export default function Countdown() {
  const t = useT();
  const snapshot = useGame((s) => s.snapshot);
  const seconds = useCountdown(snapshot?.phaseEndsAt);
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="label-caps" data-testid="countdown-round">
        {t('game.round', { n: snapshot?.round ?? 1 })}
      </p>
      <div aria-live="assertive" className="relative flex h-40 items-center justify-center">
        <AnimatePresence mode="popLayout">
          <motion.span
            key={seconds ?? 'x'}
            initial={{ y: -24, opacity: 0, rotate: -4 }}
            animate={{ y: 0, opacity: 1, rotate: 0 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={spring}
            className="text-letter font-display font-extrabold text-brand"
            data-testid="countdown-number"
          >
            {seconds ?? '…'}
          </motion.span>
        </AnimatePresence>
      </div>
      <p className="hand text-3xl text-muted">{t('game.getReady')}</p>
    </main>
  );
}
