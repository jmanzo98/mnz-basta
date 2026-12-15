import type { AutoReason, VoteEntry } from '@basta/shared';
import { AlertTriangle, ChevronLeft, ChevronRight, Copy, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useState } from 'react';
import { ReactionBar } from '../components/Reactions';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Skeleton } from '../components/ui/Skeleton';
import { Stamp } from '../components/ui/Stamp';
import { Timer } from '../components/ui/Timer';
import { categoryLabel } from '../lib/categories';
import { cn } from '../lib/cn';
import { errorMessage } from '../lib/connection';
import { useCountdown, useMediaQuery } from '../lib/hooks';
import { useLang, useT } from '../lib/i18n';
import { emitAck } from '../lib/socket';
import { useGame } from '../store/game';
import { toast } from '../store/toasts';

type Choice = { target: string; category: string; approve: boolean };

export default function Validation() {
  const t = useT();
  const lang = useLang();
  const snapshot = useGame((s) => s.snapshot);
  const vote = useGame((s) => s.vote);
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [index, setIndex] = useState(0);
  const seconds = useCountdown(vote?.endsAt ?? snapshot?.phaseEndsAt);

  if (!snapshot) return null;
  if (!vote) {
    return (
      <main
        className="mx-auto w-full max-w-3xl space-y-3 px-4 pt-6"
        data-testid="validation-loading"
      >
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </main>
    );
  }

  const isHost = snapshot.hostId === snapshot.selfId;
  const categories = vote.categories;
  const current = Math.min(index, Math.max(0, categories.length - 1));
  const pending = vote.entries.filter(
    (e) =>
      e.playerId !== snapshot.selfId &&
      e.auto.status !== 'empty' &&
      e.auto.status !== 'invalid' &&
      e.myVote === null,
  ).length;

  async function send(kind: 'vote:cast' | 'vote:hostOverride', c: Choice) {
    const res = await emitAck(kind, {
      targetPlayerId: c.target,
      categoryId: c.category,
      approve: c.approve,
    });
    if (!res.ok) toast.error(errorMessage(res));
  }

  const shown = isDesktop ? categories : categories.slice(current, current + 1);

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-24 pt-2">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold">{t('vote.title')}</h1>
          <p
            className="text-sm font-semibold text-muted"
            data-testid="vote-pending"
            aria-live="polite"
          >
            {pending > 0 ? t('vote.pending', { n: pending }) : t('vote.allVoted')}
          </p>
        </div>
        <Timer
          seconds={seconds}
          total={snapshot.settings.voteSeconds}
          label={t('vote.timeLeft')}
          testId="vote-timer"
          size={72}
        />
      </div>

      {!isDesktop && categories.length > 1 && (
        <div className="mb-3 flex items-center justify-between" data-testid="vote-carousel-nav">
          <Button
            variant="secondary"
            size="sm"
            data-testid="vote-prev"
            aria-label={t('vote.prev')}
            disabled={current === 0}
            onClick={() => setIndex(current - 1)}
          >
            <ChevronLeft className="h-4 w-4" aria-hidden />
          </Button>
          <span className="text-sm text-muted" aria-live="polite">
            {t('vote.category', { n: current + 1, total: categories.length })}
          </span>
          <Button
            variant="secondary"
            size="sm"
            data-testid="vote-next"
            aria-label={t('vote.next')}
            disabled={current >= categories.length - 1}
            onClick={() => setIndex(current + 1)}
          >
            <ChevronRight className="h-4 w-4" aria-hidden />
          </Button>
        </div>
      )}

      <div className="space-y-4">
        {shown.map((cat) => {
          const rows = vote.entries.filter((e) => e.categoryId === cat.id);
          return (
            <section
              key={cat.id}
              className="card overflow-hidden shadow-sheet"
              data-testid={`vote-category-${cat.id}`}
            >
              <h2 className="flex items-baseline gap-2 border-b-2 border-text/80 bg-pencil/25 px-4 py-2.5 text-lg font-extrabold">
                {categoryLabel(cat, lang)}
                <span className="font-display text-brand">{snapshot.letter}</span>
              </h2>
              <ul className="sheet-lined divide-y-2 divide-dashed divide-border">
                {rows.map((e, i) => (
                  <EntryRow
                    index={i}
                    key={`${e.playerId}-${e.categoryId}`}
                    entry={e}
                    isSelf={e.playerId === snapshot.selfId}
                    isHost={isHost}
                    onVote={(approve) =>
                      void send('vote:cast', {
                        target: e.playerId,
                        category: e.categoryId,
                        approve,
                      })
                    }
                    onOverride={(approve) =>
                      void send('vote:hostOverride', {
                        target: e.playerId,
                        category: e.categoryId,
                        approve,
                      })
                    }
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </div>

      <div className="mt-6">
        <ReactionBar />
      </div>
    </main>
  );
}

function reasonChips(entry: VoteEntry, t: ReturnType<typeof useT>) {
  const chips: { key: string; label: string; tone: 'warning' | 'danger'; icon: 'dup' | 'warn' }[] =
    [];
  if (entry.repeated)
    chips.push({ key: 'repeated', label: t('vote.repeated'), tone: 'warning', icon: 'dup' });
  if (entry.auto.status === 'invalid') {
    chips.push({ key: 'invalid', label: t('vote.invalid'), tone: 'danger', icon: 'warn' });
  } else if (entry.auto.status === 'suspicious') {
    chips.push({ key: 'suspicious', label: t('vote.suspicious'), tone: 'warning', icon: 'warn' });
  }
  return chips;
}

function EntryRow({
  index,
  entry,
  isSelf,
  isHost,
  onVote,
  onOverride,
}: {
  index: number;
  entry: VoteEntry;
  isSelf: boolean;
  isHost: boolean;
  onVote: (approve: boolean) => void;
  onOverride: (approve: boolean) => void;
}) {
  const t = useT();
  const player = useGame((s) => s.snapshot?.players.find((p) => p.id === entry.playerId));
  const empty = entry.auto.status === 'empty';
  const votable = !empty && entry.auto.status !== 'invalid';
  const key = `${entry.playerId}-${entry.categoryId}`;
  const chips = reasonChips(entry, t);
  const showOverride = isHost && !empty && entry.outcome === 'tie' && entry.up + entry.down > 0;
  const decided = entry.up + entry.down > 0 && entry.outcome !== 'tie';
  const struck = entry.auto.status === 'invalid' || (decided && entry.outcome === 'invalid');
  // Sellos en cascada por fila (stagger ~90 ms).
  const delay = 0.15 + index * 0.09;
  const reasons = entry.auto.reasons
    .filter((r): r is Exclude<AutoReason, 'empty'> => r !== 'empty')
    .map((r) => t(`reason.${r}`));

  return (
    <li
      className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-3 sm:grid-cols-[9rem_minmax(0,1fr)_auto]"
      data-testid={`vote-entry-${key}`}
      data-outcome={entry.outcome}
    >
      <div className="order-1 flex min-w-0 items-center gap-2">
        {player && <Avatar avatarId={player.avatarId} size={32} />}
        <span className="truncate text-sm font-bold">{player?.nickname ?? '?'}</span>
      </div>
      <div className="order-3 col-span-2 min-w-0 sm:order-2 sm:col-span-1">
        <p
          className={cn(
            'hand break-words text-[1.75rem] leading-none',
            empty && 'text-muted',
            struck && 'text-muted line-through decoration-danger decoration-[3px]',
          )}
          data-testid={`vote-answer-${key}`}
        >
          {empty ? '—' : entry.answer}
        </p>
        {(chips.length > 0 || (decided && votable)) && (
          <div className="mt-2 flex flex-wrap gap-2">
            {chips.map((c, ci) => (
              <Stamp
                key={c.key}
                data-testid={`chip-${c.key}-${key}`}
                tone={c.key === 'repeated' ? 'dup' : c.tone === 'warning' ? 'ink' : 'bad'}
                delay={delay + ci * 0.06}
              >
                {c.icon === 'dup' ? (
                  <Copy className="h-3 w-3" aria-hidden />
                ) : (
                  <AlertTriangle className="h-3 w-3" aria-hidden />
                )}
                <span title={reasons.join(', ')}>{c.label}</span>
              </Stamp>
            ))}
            {decided && votable && (
              <Stamp
                key={entry.outcome}
                tone={entry.outcome === 'valid' ? 'ok' : 'bad'}
                delay={0.05}
                data-testid={`vote-stamp-${key}`}
              >
                {entry.outcome === 'valid' ? t('vote.stampValid') : t('vote.stampInvalid')}
              </Stamp>
            )}
          </div>
        )}
        {entry.auto.status === 'suspicious' && votable && !decided && (
          <p
            className="mt-1.5 text-xs font-semibold text-warning"
            data-testid={`needs-votes-${key}`}
          >
            {t('vote.needsVotes')}
          </p>
        )}
      </div>
      {votable && (
        <div className="order-2 flex items-center gap-1.5 sm:order-3">
          {isSelf ? (
            <span className="text-xs text-muted">{t('vote.yours')}</span>
          ) : (
            <>
              <button
                type="button"
                data-testid={`vote-up-${key}`}
                aria-pressed={entry.myVote === true}
                onClick={() => onVote(true)}
                className={cn(
                  'inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-[10px] border-2 px-2.5 text-sm font-bold transition duration-micro ease-ink active:translate-y-0.5',
                  entry.myVote === true
                    ? 'border-text bg-success on-brand shadow-press-sm'
                    : 'border-text/50 hover:border-text',
                )}
              >
                <ThumbsUp className="h-4 w-4" aria-hidden />
                <span className="sr-only">{t('vote.approve', { answer: entry.answer })}</span>
                <span data-testid={`vote-up-count-${key}`}>{entry.up}</span>
              </button>
              <button
                type="button"
                data-testid={`vote-down-${key}`}
                aria-pressed={entry.myVote === false}
                onClick={() => onVote(false)}
                className={cn(
                  'inline-flex h-11 min-w-11 items-center justify-center gap-1 rounded-[10px] border-2 px-2.5 text-sm font-bold transition duration-micro ease-ink active:translate-y-0.5',
                  entry.myVote === false
                    ? 'border-text bg-danger on-brand shadow-press-sm'
                    : 'border-text/50 hover:border-text',
                )}
              >
                <ThumbsDown className="h-4 w-4" aria-hidden />
                <span className="sr-only">{t('vote.reject', { answer: entry.answer })}</span>
                <span data-testid={`vote-down-count-${key}`}>{entry.down}</span>
              </button>
            </>
          )}
        </div>
      )}
      {showOverride && (
        <div
          className="order-5 col-span-2 flex flex-wrap items-center justify-end gap-2 sm:col-span-3"
          data-testid={`override-${key}`}
        >
          <span className="text-xs text-warning">{t('vote.tie')}</span>
          <Button
            size="sm"
            variant="secondary"
            data-testid={`override-valid-${key}`}
            onClick={() => onOverride(true)}
          >
            {t('vote.forceValid')}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            data-testid={`override-invalid-${key}`}
            onClick={() => onOverride(false)}
          >
            {t('vote.forceInvalid')}
          </Button>
        </div>
      )}
    </li>
  );
}
