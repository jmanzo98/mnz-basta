import type { AnswerOutcome } from '@basta/shared';
import { Hand, SkipForward } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { errorMessage } from '../lib/connection';
import { emitAck } from '../lib/socket';
import { toast } from '../store/toasts';
import { CountUp } from '../components/CountUp';
import { ReactionBar } from '../components/Reactions';
import { Avatar } from '../components/ui/Avatar';
import { Skeleton } from '../components/ui/Skeleton';
import { categoryLabel } from '../lib/categories';
import { cn } from '../lib/cn';
import { useCountdown } from '../lib/hooks';
import { useLang, useT } from '../lib/i18n';
import { useGame } from '../store/game';

const outcomeStyle: Record<AnswerOutcome, string> = {
  solo: 'bg-success/15 text-success',
  unique: 'bg-success/15 text-success',
  duplicate: 'bg-warning/15 text-warning',
  invalid: 'bg-danger/15 text-danger',
  empty: 'bg-danger/10 text-danger',
};

export default function Results() {
  const t = useT();
  const lang = useLang();
  const snapshot = useGame((s) => s.snapshot);
  const results = useGame((s) => s.results);
  const seconds = useCountdown(snapshot?.phaseEndsAt);

  if (!snapshot) return null;
  if (!results) {
    return (
      <main className="mx-auto w-full max-w-4xl space-y-3 px-4 pt-6" data-testid="results-loading">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-64" />
      </main>
    );
  }

  const categories = snapshot.settings.categories;
  const rows = [...results.scores]
    .map((s) => ({ s, total: results.totals[s.playerId] ?? 0 }))
    .sort((a, b) => b.total - a.total);
  const stopper = results.stoppedBy
    ? snapshot.players.find((p) => p.id === results.stoppedBy)?.nickname
    : null;

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-24 pt-2">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted">
            {t('game.round', { n: results.round })}
          </p>
          <h1 className="text-2xl font-bold">
            {t('results.title')} ·{' '}
            <span className="font-display text-accent">{results.letter}</span>
          </h1>
          {stopper && (
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted">
              <Hand className="h-4 w-4" aria-hidden />
              {t('results.stoppedBy', { name: stopper })}
            </p>
          )}
        </div>
        <div className="flex items-center gap-3">
          {seconds !== null && (
            <p className="text-sm text-muted" aria-live="polite" data-testid="results-countdown">
              {t('results.next', { n: seconds })}
            </p>
          )}
          {snapshot.hostId === snapshot.selfId && (
            <Button
              size="sm"
              data-testid="results-next"
              onClick={() =>
                void emitAck('game:start', {}).then((r) => {
                  if (!r.ok) toast.error(errorMessage(r));
                })
              }
            >
              <SkipForward className="h-4 w-4" aria-hidden />
              {t('results.skip')}
            </Button>
          )}
        </div>
      </div>

      <div className="card overflow-x-auto" data-testid="results-table">
        <table className="w-full min-w-[34rem] border-collapse text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs text-muted">
              <th scope="col" className="sticky left-0 bg-surface px-3 py-2.5 font-medium">
                {t('results.player')}
              </th>
              {categories.map((c) => (
                <th key={c.id} scope="col" className="px-2 py-2.5 font-medium">
                  {categoryLabel(c, lang)}
                </th>
              ))}
              <th scope="col" className="px-2 py-2.5 text-right font-medium">
                {t('results.round')}
              </th>
              <th scope="col" className="px-3 py-2.5 text-right font-medium">
                {t('results.total')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ s, total }) => {
              const player = snapshot.players.find((p) => p.id === s.playerId);
              return (
                <tr
                  key={s.playerId}
                  className="border-b border-border last:border-0"
                  data-testid={`result-row-${s.playerId}`}
                >
                  <th
                    scope="row"
                    className="sticky left-0 bg-surface px-3 py-2.5 text-left font-medium"
                  >
                    <span className="flex items-center gap-2">
                      {player && <Avatar avatarId={player.avatarId} size={32} />}
                      <span className="max-w-[8rem] truncate">{player?.nickname ?? '?'}</span>
                    </span>
                  </th>
                  {categories.map((c) => {
                    const a = s.answers[c.id];
                    return (
                      <td key={c.id} className="px-2 py-2 align-top">
                        {a && (
                          <div
                            className={cn('rounded-xl px-2 py-1', outcomeStyle[a.outcome])}
                            data-testid={`cell-${s.playerId}-${c.id}`}
                            data-outcome={a.outcome}
                          >
                            <p className="max-w-[7rem] truncate text-xs opacity-90">
                              {a.raw.trim() || '—'}
                            </p>
                            <p className="font-semibold tabular-nums">
                              {a.points > 0 ? `+${a.points}` : a.points}
                            </p>
                          </div>
                        )}
                      </td>
                    );
                  })}
                  <td
                    className="px-2 py-2.5 text-right tabular-nums"
                    data-testid={`round-points-${s.playerId}`}
                  >
                    <span className="font-semibold">{s.total >= 0 ? `+${s.total}` : s.total}</span>
                    {s.stopAdjustment !== 0 && (
                      <span
                        className={cn(
                          'block text-xs',
                          s.stopAdjustment > 0 ? 'text-success' : 'text-danger',
                        )}
                      >
                        BASTA {s.stopAdjustment > 0 ? `+${s.stopAdjustment}` : s.stopAdjustment}
                      </span>
                    )}
                  </td>
                  <td className="px-3 py-2.5 text-right font-display text-lg font-bold tabular-nums">
                    <CountUp from={total - s.total} to={total} testId={`total-${s.playerId}`} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul
        className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted"
        aria-label={t('results.legend')}
      >
        <li>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-success" aria-hidden />
          {t('results.legendUnique')}
        </li>
        <li>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-warning" aria-hidden />
          {t('results.legendDuplicate')}
        </li>
        <li>
          <span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-danger" aria-hidden />
          {t('results.legendInvalid')}
        </li>
      </ul>

      <div className="mt-6">
        <ReactionBar />
      </div>
    </main>
  );
}
