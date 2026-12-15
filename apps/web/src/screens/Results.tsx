import {
  availableLetters,
  nextAfterResults,
  type AnswerOutcome,
  type RoomSnapshot,
  type RoundResults,
} from '@basta/shared';
import { Hand, Pause, Play, SkipForward, Trophy } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { errorMessage } from '../lib/connection';
import { emitAck } from '../lib/socket';
import { toast } from '../store/toasts';
import { CountUp } from '../components/CountUp';
import { ReactionBar } from '../components/Reactions';
import { Avatar } from '../components/ui/Avatar';
import { Scribble } from '../components/ui/Scribble';
import { Skeleton } from '../components/ui/Skeleton';
import { categoryLabel } from '../lib/categories';
import { cn } from '../lib/cn';
import { useCountdown, useMediaQuery } from '../lib/hooks';
import { useLang, useT } from '../lib/i18n';
import { useGame } from '../store/game';

// Celdas como anotaciones en tinta: válida (verde), repetida (ocre, trazo discontinuo), anulada (rojo).
const outcomeStyle: Record<AnswerOutcome, string> = {
  solo: 'border-2 border-success/70 text-success',
  unique: 'border-2 border-success/70 text-success',
  duplicate: 'border-2 border-dashed border-warning/80 text-warning',
  invalid: 'border-2 border-danger/50 text-danger',
  empty: 'border-2 border-dashed border-danger/40 text-danger',
};

export default function Results() {
  const t = useT();
  const lang = useLang();
  const snapshot = useGame((s) => s.snapshot);
  const results = useGame((s) => s.results);
  const seconds = useCountdown(snapshot?.phaseEndsAt);
  // En teléfono la tabla ancha se cambia por una hoja por jugador (sin scroll lateral).
  const wide = useMediaQuery('(min-width: 640px)');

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
  // Misma regla que el servidor: si tras esta ronda la partida termina, el botón lleva al podio.
  const isFinal =
    nextAfterResults(
      snapshot.settings.end,
      results.round,
      results.totals,
      availableLetters(snapshot.settings.letters, snapshot.usedLetters).length,
    ) === 'FINISH';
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
          <p className="label-caps" data-testid="results-round" data-final={isFinal || undefined}>
            {t('game.round', { n: results.round })}
            {isFinal && <> · {t('results.lastRound')}</>}
          </p>
          <h1 className="text-3xl font-extrabold">
            {t('results.title')} · <span className="font-display text-brand">{results.letter}</span>
          </h1>
          {stopper && (
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted">
              <Hand className="h-4 w-4" aria-hidden />
              {t('results.stoppedBy', { name: stopper })}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {snapshot.paused ? (
            <p
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-warning"
              aria-live="polite"
              data-testid="results-paused"
            >
              <Pause className="h-4 w-4" aria-hidden />
              {t('results.paused')}
            </p>
          ) : (
            seconds !== null && (
              <p className="text-sm text-muted" aria-live="polite" data-testid="results-countdown">
                {isFinal
                  ? t('results.podiumIn', { n: seconds })
                  : t('results.next', { n: seconds })}
              </p>
            )
          )}
          {snapshot.hostId === snapshot.selfId && (
            <Button
              size="sm"
              variant="secondary"
              className="whitespace-nowrap"
              data-testid="results-pause"
              aria-pressed={snapshot.paused}
              onClick={() =>
                void emitAck('round:pause', { paused: !snapshot.paused }).then((r) => {
                  if (!r.ok) toast.error(errorMessage(r));
                })
              }
            >
              {snapshot.paused ? (
                <Play className="h-4 w-4" aria-hidden />
              ) : (
                <Pause className="h-4 w-4" aria-hidden />
              )}
              {snapshot.paused ? t('results.resume') : t('results.pause')}
            </Button>
          )}
          {snapshot.hostId === snapshot.selfId && (
            <Button
              size="sm"
              className="whitespace-nowrap"
              data-testid="results-next"
              onClick={() =>
                void emitAck('game:start', {}).then((r) => {
                  if (!r.ok) toast.error(errorMessage(r));
                })
              }
            >
              {isFinal ? (
                <Trophy className="h-4 w-4" aria-hidden />
              ) : (
                <SkipForward className="h-4 w-4" aria-hidden />
              )}
              {isFinal ? t('results.toPodium') : t('results.skip')}
            </Button>
          )}
        </div>
      </div>

      {wide ? (
        <div className="card overflow-x-auto shadow-sheet" data-testid="results-table">
          <table className="w-full min-w-[34rem] border-collapse text-sm">
            <thead>
              <tr className="border-b-2 border-text/80 bg-pencil/25 text-left text-xs font-extrabold uppercase tracking-wider">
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
              {rows.map(({ s, total }, rowIdx) => {
                const winner = rowIdx === 0 && total > 0;
                const player = snapshot.players.find((p) => p.id === s.playerId);
                return (
                  <tr
                    key={s.playerId}
                    className="border-b-2 border-dashed border-border last:border-0"
                    data-testid={`result-row-${s.playerId}`}
                  >
                    <th
                      scope="row"
                      className="sticky left-0 bg-surface px-3 py-2.5 text-left font-medium"
                    >
                      <span className="flex items-center gap-2">
                        {player && <Avatar avatarId={player.avatarId} size={32} />}
                        <span className="relative max-w-[8rem] font-bold">
                          <span className="block truncate">{player?.nickname ?? '?'}</span>
                          {winner && (
                            <Scribble
                              className="absolute -bottom-1.5 left-0 h-2 text-brand"
                              delay={0.9}
                              duration={0.5}
                            />
                          )}
                        </span>
                      </span>
                    </th>
                    {categories.map((c) => {
                      const a = s.answers[c.id];
                      return (
                        <td key={c.id} className="px-2 py-2 align-top">
                          {a && (
                            <div
                              className={cn('rounded-md px-2 py-1', outcomeStyle[a.outcome])}
                              data-testid={`cell-${s.playerId}-${c.id}`}
                              data-outcome={a.outcome}
                            >
                              <p
                                className={cn(
                                  'hand max-w-[7rem] truncate text-xl leading-none text-text',
                                  (a.outcome === 'invalid' || a.outcome === 'empty') &&
                                    'text-muted line-through decoration-danger decoration-2',
                                )}
                              >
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
                      <span className="font-semibold">
                        {s.total >= 0 ? `+${s.total}` : s.total}
                      </span>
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
                    <td className="px-3 py-2.5 text-right font-display text-2xl font-extrabold tabular-nums">
                      <CountUp from={total - s.total} to={total} testId={`total-${s.playerId}`} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <MobileResults rows={rows} categories={categories} />
      )}

      <ul
        className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted"
        aria-label={t('results.legend')}
      >
        <li>
          <span
            className="mr-1.5 inline-block h-3 w-3 rounded-sm border-2 border-success"
            aria-hidden
          />
          {t('results.legendUnique')}
        </li>
        <li>
          <span
            className="mr-1.5 inline-block h-3 w-3 rounded-sm border-2 border-dashed border-warning"
            aria-hidden
          />
          {t('results.legendDuplicate')}
        </li>
        <li>
          <span
            className="mr-1.5 inline-block h-3 w-3 rounded-sm border-2 border-danger"
            aria-hidden
          />
          {t('results.legendInvalid')}
        </li>
      </ul>

      <div className="mt-6">
        <ReactionBar />
      </div>
    </main>
  );
}

type ResultRow = { s: RoundResults['scores'][number]; total: number };

/** Resultados en teléfono: una tarjeta por jugador con total grande y respuestas en 2 columnas. */
function MobileResults({
  rows,
  categories,
}: {
  rows: ResultRow[];
  categories: RoomSnapshot['settings']['categories'];
}) {
  const t = useT();
  const lang = useLang();
  const players = useGame((st) => st.snapshot?.players ?? []);
  return (
    <ol className="space-y-3" data-testid="results-table">
      {rows.map(({ s, total }, i) => {
        const player = players.find((p) => p.id === s.playerId);
        const rank = rows.findIndex((r) => r.total === total) + 1;
        const winner = i === 0 && total > 0;
        return (
          <li
            key={s.playerId}
            className={cn('card p-3', winner ? 'shadow-sheet' : 'shadow-none')}
            data-testid={`result-row-${s.playerId}`}
          >
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  'w-6 text-center font-display text-2xl font-extrabold tabular-nums',
                  winner ? 'text-brand' : 'text-muted',
                )}
                aria-hidden
              >
                {rank}
              </span>
              <span className="sr-only">{t('results.rank', { n: rank })}</span>
              {player && <Avatar avatarId={player.avatarId} size={36} />}
              <div className="min-w-0 flex-1">
                <p className="relative w-fit max-w-full font-bold">
                  <span className="block truncate">{player?.nickname ?? '?'}</span>
                  {winner && (
                    <Scribble
                      className="absolute -bottom-1.5 left-0 h-2 text-brand"
                      delay={0.9}
                      duration={0.5}
                    />
                  )}
                </p>
                <p className="mt-0.5 text-xs text-muted" data-testid={`round-points-${s.playerId}`}>
                  <span className="font-bold tabular-nums text-text">
                    {s.total >= 0 ? `+${s.total}` : s.total}
                  </span>{' '}
                  <span>{t('results.thisRound')}</span>
                  {s.stopAdjustment !== 0 && (
                    <span
                      className={cn(
                        'ml-1.5 font-semibold',
                        s.stopAdjustment > 0 ? 'text-success' : 'text-danger',
                      )}
                    >
                      · BASTA {s.stopAdjustment > 0 ? `+${s.stopAdjustment}` : s.stopAdjustment}
                    </span>
                  )}
                </p>
              </div>
              <CountUp
                from={total - s.total}
                to={total}
                testId={`total-${s.playerId}`}
                className="font-display text-3xl font-extrabold tabular-nums"
              />
            </div>
            <ul className="mt-3 grid grid-cols-2 gap-2">
              {categories.map((c) => {
                const a = s.answers[c.id];
                if (!a) return null;
                const struck = a.outcome === 'invalid' || a.outcome === 'empty';
                return (
                  <li
                    key={c.id}
                    className={cn('min-w-0 rounded-md px-2 py-1.5', outcomeStyle[a.outcome])}
                    data-testid={`cell-${s.playerId}-${c.id}`}
                    data-outcome={a.outcome}
                  >
                    <p className="truncate text-[0.65rem] font-bold uppercase tracking-wider text-muted">
                      {categoryLabel(c, lang)}
                    </p>
                    <div className="flex items-baseline justify-between gap-2">
                      <span
                        className={cn(
                          'hand min-w-0 truncate text-lg leading-tight text-text',
                          struck && 'text-muted line-through decoration-danger decoration-2',
                        )}
                      >
                        {a.raw.trim() || '—'}
                      </span>
                      <span className="shrink-0 text-xs font-bold tabular-nums">
                        {a.points > 0 ? `+${a.points}` : a.points}
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          </li>
        );
      })}
    </ol>
  );
}
