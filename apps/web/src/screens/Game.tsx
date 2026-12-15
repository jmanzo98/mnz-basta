import { LIMITS, startsWithLetter } from '@basta/shared';
import { Check, Eye, Hand, X } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Stamp } from '../components/ui/Stamp';
import { Button } from '../components/ui/Button';
import { Avatar } from '../components/ui/Avatar';
import { Timer } from '../components/ui/Timer';
import { useAutosave } from '../lib/autosave';
import { categoryLabel } from '../lib/categories';
import { cn } from '../lib/cn';
import { errorMessage } from '../lib/connection';
import { useCountdown } from '../lib/hooks';
import { useLang, useT } from '../lib/i18n';
import { emitAck } from '../lib/socket';
import { sfx, vibrate } from '../lib/sound';
import { selectSelf, useGame } from '../store/game';
import { toast } from '../store/toasts';

export default function Game() {
  const t = useT();
  const lang = useLang();
  const snapshot = useGame((s) => s.snapshot);
  const answers = useGame((s) => s.answers);
  const setAnswer = useGame((s) => s.setAnswer);
  const stoppedBy = useGame((s) => s.stoppedBy);
  const stopRef = useRef<HTMLButtonElement>(null);
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  const [stopping, setStopping] = useState(false);
  const [announce, setAnnounce] = useState('');

  const phase = snapshot?.phase;
  const grace = phase === 'STOP_GRACE';
  const self = selectSelf(snapshot);
  const isPlayer = self?.role === 'player';
  const seconds = useCountdown(snapshot?.phaseEndsAt);
  const flush = useAutosave(
    snapshot?.round ?? 0,
    answers,
    !!isPlayer && (phase === 'PLAYING' || grace),
  );

  const roundSeconds = snapshot?.settings.roundSeconds ?? null;
  const unlimited = roundSeconds === null && !grace;

  // Tic final + anuncios accesibles en umbrales (no cada segundo).
  useEffect(() => {
    if (seconds === null || unlimited) return;
    if (seconds > 0 && seconds <= 10) sfx.urgent(seconds);
    if (seconds === 30 || seconds === 10 || seconds === 5) {
      setAnnounce(t('game.secondsLeft', { n: seconds }));
    }
  }, [seconds, unlimited, t]);

  // Momento BASTA: sello grande + sacudida corta + vibración, para todos los jugadores.
  const [stampShown, setStampShown] = useState(false);
  useEffect(() => {
    if (!stoppedBy) return;
    setStampShown(true);
    vibrate([40, 30, 60]);
    const id = setTimeout(() => setStampShown(false), 900);
    return () => clearTimeout(id);
  }, [stoppedBy]);

  // Al decir BASTA la hoja se congela al instante: nadie escribe ni una letra más.
  // Se envía lo último escrito; la gracia del servidor solo cubre la latencia de red.
  const locked = grace || !!stoppedBy;
  useEffect(() => {
    if (!locked) return;
    const el = document.activeElement;
    if (el instanceof HTMLInputElement && el.form) el.blur();
    void flush();
  }, [locked, flush]);

  useEffect(() => {
    if (stoppedBy && snapshot) {
      const who = snapshot.players.find((p) => p.id === stoppedBy.by)?.nickname ?? '';
      setAnnounce(t('game.stoppedBy', { name: who }));
    }
  }, [stoppedBy, snapshot, t]);

  if (!snapshot) return null;
  const categories = snapshot.settings.categories;
  const letter = snapshot.letter ?? '?';
  const allFilled = categories.every((c) => (answers[c.id] ?? '').trim() !== '');
  const canStop = isPlayer && phase === 'PLAYING' && allFilled && !stopping;
  const rivals = snapshot.players.filter((p) => p.role === 'player' && p.id !== snapshot.selfId);
  const filledSelf = categories.filter((c) => (answers[c.id] ?? '').trim() !== '').length;
  const stopperName = stoppedBy
    ? (snapshot.players.find((p) => p.id === stoppedBy.by)?.nickname ?? '')
    : '';

  async function stop() {
    if (!canStop) return;
    setStopping(true);
    vibrate(80);
    await flush();
    const res = await emitAck('round:stop', {});
    setStopping(false);
    if (!res.ok) toast.error(errorMessage(res));
  }

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>, idx: number) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const next = inputs.current[idx + 1];
    if (next) next.focus();
    else stopRef.current?.focus();
  }

  return (
    <main
      className={cn(
        'mx-auto w-full max-w-5xl px-4 pb-32 pt-2 lg:pb-10',
        stampShown && 'animate-stamp-shake',
      )}
    >
      <AnimatePresence>
        {stampShown && (
          <div
            className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center"
            aria-hidden
          >
            <Stamp tone="brand" size="xl">
              {t('game.stop')}
            </Stamp>
          </div>
        )}
      </AnimatePresence>
      <div className="sr-only-live" aria-live="polite" data-testid="game-announce">
        {announce}
      </div>

      <div className="mb-6 flex items-center justify-between gap-4">
        <div>
          <p className="label-caps" data-testid="game-round">
            {t('game.round', { n: snapshot.round })}
          </p>
          <div className="mt-2 inline-flex h-28 w-24 items-center justify-center rounded-[14px] border-[3px] border-text bg-surface shadow-press sm:h-32 sm:w-28">
            <span
              className="font-display text-7xl font-extrabold leading-none text-brand sm:text-8xl"
              data-testid="game-letter"
              aria-label={t('game.letterIs', { letter })}
            >
              {letter}
            </span>
          </div>
        </div>
        <Timer
          seconds={unlimited ? null : seconds}
          total={grace ? 2 : roundSeconds}
          label={t('game.timeLeft')}
          testId="game-timer"
        />
      </div>

      {grace && (
        <div
          role="alert"
          data-testid="game-grace"
          className="mb-4 flex items-center gap-2 rounded-[10px] border-2 border-brand bg-brand/10 px-4 py-3 text-sm font-bold text-brand"
        >
          <Hand className="h-4 w-4" aria-hidden />
          {t('game.stoppedBy', { name: stopperName })} · {t('game.collecting')}
        </div>
      )}

      {!isPlayer && (
        <div
          className="mb-4 flex items-center gap-2 rounded-[10px] border-2 border-dashed border-accent px-4 py-3 text-sm font-semibold text-accent"
          data-testid="game-spectating"
        >
          <Eye className="h-4 w-4" aria-hidden />
          {t('game.spectating')}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
        <form
          onSubmit={(e) => e.preventDefault()}
          className="card relative overflow-hidden py-3 pl-10 pr-3 shadow-sheet sm:pl-12"
          aria-label={t('game.answers')}
          data-testid="game-answers"
        >
          <span aria-hidden className="absolute inset-y-0 left-6 w-0.5 bg-margin sm:left-8" />
          {categories.map((c, idx) => {
            const value = answers[c.id] ?? '';
            const filled = value.trim() !== '';
            const ok = filled && startsWithLetter(value, letter);
            const label = categoryLabel(c, lang);
            const inputId = `answer-${c.id}`;
            return (
              <div key={c.id} className="flex items-end gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <label htmlFor={inputId} className="label-caps block">
                    {label}
                  </label>
                  <input
                    id={inputId}
                    ref={(el) => {
                      inputs.current[idx] = el;
                    }}
                    data-testid={`game-answer-${c.id}`}
                    value={value}
                    maxLength={LIMITS.answerMax}
                    disabled={!isPlayer}
                    readOnly={locked}
                    aria-readonly={locked || undefined}
                    autoComplete="off"
                    autoCapitalize="words"
                    enterKeyHint={idx === categories.length - 1 ? 'done' : 'next'}
                    placeholder={`${letter}…`}
                    aria-describedby={`${inputId}-status`}
                    onChange={(e) => {
                      if (!locked) setAnswer(c.id, e.target.value);
                    }}
                    onBlur={() => void flush()}
                    onKeyDown={(e) => onKeyDown(e, idx)}
                    className="hand h-12 w-full border-0 border-b-2 border-rule bg-transparent px-1 text-[1.9rem] leading-none text-text transition-colors duration-micro placeholder:text-muted/50 focus:border-accent focus:outline-none focus-visible:ring-0 disabled:opacity-60 read-only:text-muted"
                  />
                </div>
                <span
                  id={`${inputId}-status`}
                  data-testid={`game-check-${c.id}`}
                  data-state={!filled ? 'empty' : ok ? 'ok' : 'wrong'}
                  className={cn(
                    'flex h-9 w-9 shrink-0 items-center justify-center rounded-full',
                    ok
                      ? 'border-2 border-success text-success'
                      : filled
                        ? 'border-2 border-danger text-danger'
                        : 'border-2 border-dashed border-border text-transparent',
                  )}
                >
                  {ok ? (
                    <Check className="h-5 w-5" aria-hidden />
                  ) : filled ? (
                    <X className="h-5 w-5" aria-hidden />
                  ) : null}
                  <span className="sr-only">
                    {ok ? t('game.valid') : filled ? t('game.wrongLetter', { letter }) : ''}
                  </span>
                </span>
              </div>
            );
          })}
        </form>

        <aside className="space-y-4">
          <div className="card p-4">
            <h2 className="text-lg font-extrabold">{t('game.rivals')}</h2>
            {rivals.length > 0 && (
              <p
                className="mb-3 mt-0.5 text-xs text-muted"
                aria-live="polite"
                data-testid="rivals-done"
              >
                {t('game.doneCount', {
                  n: rivals.filter((p) => p.filledCount >= categories.length).length,
                  total: rivals.length,
                })}
              </p>
            )}
            <ul className="space-y-3" data-testid="rival-list">
              {rivals.length === 0 && <li className="text-xs text-muted">{t('game.noRivals')}</li>}
              {rivals.map((p) => (
                <li
                  key={p.id}
                  data-testid={`rival-${p.id}`}
                  className={cn(!p.connected && 'opacity-50')}
                >
                  <div className="mb-1 flex items-center gap-2 text-sm">
                    <Avatar avatarId={p.avatarId} size={30} />
                    <span className="flex-1 truncate">{p.nickname}</span>
                    <span
                      className="tabular-nums text-xs text-muted"
                      data-testid={`rival-count-${p.id}`}
                    >
                      {p.filledCount}/{categories.length}
                    </span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label={t('game.progressOf', { name: p.nickname })}
                    aria-valuemin={0}
                    aria-valuemax={categories.length}
                    aria-valuenow={p.filledCount}
                    className="h-2.5 overflow-hidden rounded-full border-2 border-text/70 bg-surface"
                  >
                    <div
                      className="h-full bg-pencil transition-[width] duration-move ease-ink"
                      style={{
                        width: `${(p.filledCount / Math.max(1, categories.length)) * 100}%`,
                      }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {isPlayer && (
            <div className="fixed inset-x-0 bottom-0 z-30 border-t-2 border-text bg-bg p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0">
              <p
                className="mb-2 hidden text-center text-xs text-muted lg:block"
                data-testid="game-progress"
              >
                {t('game.filled', { n: filledSelf, total: categories.length })}
              </p>
              <Button
                ref={stopRef}
                variant="primary"
                size="xl"
                className="w-full"
                data-testid="game-stop"
                disabled={!canStop}
                loading={stopping}
                aria-describedby="stop-hint"
                onClick={() => void stop()}
              >
                {t('game.stop')}
              </Button>
              <p id="stop-hint" className="mt-1.5 text-center text-xs text-muted">
                {allFilled
                  ? t('game.stopReady')
                  : t('game.stopHint', { n: categories.length - filledSelf })}
              </p>
            </div>
          )}
        </aside>
      </div>
    </main>
  );
}
