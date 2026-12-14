import { AnimatePresence, motion } from 'framer-motion';
import { useCountdown } from '../lib/hooks';
import { useT } from '../lib/i18n';
import { useGame } from '../store/game';

export default function Countdown() {
  const t = useT();
  const snapshot = useGame((s) => s.snapshot);
  const seconds = useCountdown(snapshot?.phaseEndsAt);
  return (
    <main className="flex min-h-[70vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <p className="text-sm uppercase tracking-widest text-muted" data-testid="countdown-round">
        {t('game.round', { n: snapshot?.round ?? 1 })}
      </p>
      <div aria-live="assertive" className="relative flex h-40 items-center justify-center">
        <AnimatePresence mode="popLayout">
          <motion.span
            key={seconds ?? 'x'}
            initial={{ scale: 0.4, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 1.6, opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="font-display text-[8rem] font-bold leading-none text-accent"
            data-testid="countdown-number"
          >
            {seconds ?? '…'}
          </motion.span>
        </AnimatePresence>
      </div>
      <p className="text-muted">{t('game.getReady')}</p>
    </main>
  );
}
