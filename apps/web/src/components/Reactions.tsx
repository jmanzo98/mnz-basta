import { REACTION_EMOJIS } from '@basta/shared';
import { useEffect } from 'react';
import { emitAck } from '../lib/socket';
import { useT } from '../lib/i18n';
import { useGame } from '../store/game';

/** Barra de reacciones rápidas. */
export function ReactionBar() {
  const t = useT();
  return (
    <div
      role="group"
      aria-label={t('reactions.title')}
      className="flex flex-wrap items-center justify-center gap-1"
    >
      {REACTION_EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          data-testid={`reaction-${emoji}`}
          aria-label={`${t('reactions.send')} ${emoji}`}
          onClick={() => void emitAck('reaction:send', { emoji })}
          className="h-10 w-10 rounded-[10px] text-xl transition hover:bg-border/40 active:scale-90"
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}

function Floating({ id, emoji, x }: { id: number; emoji: string; x: number }) {
  const remove = useGame((s) => s.removeReaction);
  useEffect(() => {
    const timer = setTimeout(() => remove(id), 2300);
    return () => clearTimeout(timer);
  }, [id, remove]);
  return (
    <span className="float-up absolute bottom-0 text-3xl" style={{ left: `${x}%` }}>
      {emoji}
    </span>
  );
}

/** Capa de emojis flotantes (decorativa). */
export function FloatingReactions() {
  const reactions = useGame((s) => s.reactions);
  return (
    <div
      aria-hidden
      data-testid="floating-reactions"
      className="pointer-events-none fixed inset-x-0 bottom-16 z-40 h-64 overflow-hidden"
    >
      {reactions.map((r) => (
        <Floating key={r.id} id={r.id} emoji={r.emoji} x={r.x} />
      ))}
    </div>
  );
}
