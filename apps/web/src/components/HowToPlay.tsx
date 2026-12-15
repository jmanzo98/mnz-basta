import { CircleHelp } from 'lucide-react';
import { useState } from 'react';
import { DEFAULT_SCORING_RULES } from '@basta/shared';
import { useT } from '../lib/i18n';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';

/** Botón + diálogo con las reglas en 5 pasos (los puntos son los de la partida por defecto). */
export function HowToPlay({ className }: { className?: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const r = DEFAULT_SCORING_RULES;
  const steps = [
    t('howto.s1'),
    t('howto.s2'),
    t('howto.s3'),
    t('howto.s4'),
    t('howto.s5', {
      unique: r.uniquePoints,
      dup: r.duplicatePoints,
      solo: r.soloPoints,
      stop: r.stopBonusPoints,
    }),
  ];
  return (
    <>
      <button
        type="button"
        data-testid="howto-open"
        onClick={() => setOpen(true)}
        className={
          className ??
          'inline-flex h-10 items-center gap-1.5 rounded-[10px] px-2.5 text-sm font-bold text-muted hover:bg-border/40 hover:text-text'
        }
      >
        <CircleHelp className="h-4 w-4" aria-hidden />
        {t('howto.button')}
      </button>
      <Modal
        open={open}
        title={t('howto.title')}
        onClose={() => setOpen(false)}
        testId="howto-modal"
      >
        <ol className="space-y-3" data-testid="howto-steps">
          {steps.map((text, i) => (
            <li key={i} className="flex gap-3 text-sm">
              <span
                aria-hidden
                className="hand flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 border-text text-lg leading-none"
              >
                {i + 1}
              </span>
              <span className="pt-1">{text}</span>
            </li>
          ))}
        </ol>
        <div className="mt-5 flex justify-end">
          <Button onClick={() => setOpen(false)}>{t('howto.close')}</Button>
        </div>
      </Modal>
    </>
  );
}
