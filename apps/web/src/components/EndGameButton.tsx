import { Flag } from 'lucide-react';
import { useState } from 'react';
import { errorMessage } from '../lib/connection';
import { useT } from '../lib/i18n';
import { emitAck } from '../lib/socket';
import { useGame } from '../store/game';
import { toast } from '../store/toasts';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';

const IN_GAME = new Set([
  'COUNTDOWN',
  'LETTER_DRAW',
  'PLAYING',
  'STOP_GRACE',
  'VALIDATING',
  'ROUND_RESULTS',
]);

/**
 * Solo anfitrión: corta la partida en curso. Con rondas ya cerradas se va al podio;
 * si aún no cerró ninguna, todos vuelven a la mesa de espera (útil cuando alguien
 * quedó de espectador y quieren rearmar la partida).
 */
export function EndGameButton() {
  const t = useT();
  const snapshot = useGame((s) => s.snapshot);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!snapshot || snapshot.hostId !== snapshot.selfId || !IN_GAME.has(snapshot.phase)) {
    return null;
  }
  const closedRounds = snapshot.phase === 'ROUND_RESULTS' ? snapshot.round : snapshot.round - 1;

  async function end() {
    setBusy(true);
    const res = await emitAck('game:end', {});
    setBusy(false);
    if (!res.ok) {
      toast.error(errorMessage(res));
      return;
    }
    setOpen(false);
  }

  return (
    <>
      <button
        type="button"
        data-testid="end-game"
        onClick={() => setOpen(true)}
        className="inline-flex h-10 items-center gap-1.5 rounded-[10px] px-2.5 text-xs font-bold text-danger hover:bg-danger/10"
      >
        <Flag className="h-4 w-4" aria-hidden />
        <span className="hidden sm:inline">{t('end.button')}</span>
        <span className="sr-only sm:hidden">{t('end.button')}</span>
      </button>
      <Modal open={open} title={t('end.title')} onClose={() => setOpen(false)} testId="end-modal">
        <p className="text-sm text-muted">
          {closedRounds === 0
            ? t('end.noRounds')
            : closedRounds === 1
              ? t('end.withPodiumOne')
              : t('end.withPodium', { n: closedRounds })}
        </p>
        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            {t('end.cancel')}
          </Button>
          <Button
            variant="danger"
            loading={busy}
            data-testid="end-confirm"
            onClick={() => void end()}
          >
            <Flag className="h-4 w-4" aria-hidden />
            {t('end.confirm')}
          </Button>
        </div>
      </Modal>
    </>
  );
}
