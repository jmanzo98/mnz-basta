import { AnimatePresence, motion } from 'framer-motion';
import { Crown, DoorOpen, LogOut, RotateCcw, Star, Hand, Medal, Trophy } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Confetti } from '../components/Confetti';
import { ReactionBar } from '../components/Reactions';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Scribble } from '../components/ui/Scribble';
import { Stamp } from '../components/ui/Stamp';
import { CountUp } from '../components/CountUp';
import { useMediaQuery } from '../lib/hooks';
import { ease } from '../lib/motion';
import type { PlayerPublic } from '@basta/shared';
import { Skeleton } from '../components/ui/Skeleton';
import { categoryLabel } from '../lib/categories';
import { cn } from '../lib/cn';
import { errorMessage, leaveRoom } from '../lib/connection';
import { useLang, useT } from '../lib/i18n';
import { emitAck } from '../lib/socket';
import { useGame } from '../store/game';
import { toast } from '../store/toasts';
import { sfx, vibrate } from '../lib/sound';

const heights: Record<number, string> = { 1: 'h-40', 2: 'h-28', 3: 'h-20' };
// Podio de cartulina: 1.º amarillo lápiz, 2.º hoja, 3.º renglón.
const tones: Record<number, string> = {
  1: 'bg-pencil text-[#2A2722]',
  2: 'bg-surface text-text',
  3: 'bg-rule text-text',
};

export default function GameOver() {
  const t = useT();
  const lang = useLang();
  const navigate = useNavigate();
  const snapshot = useGame((s) => s.snapshot);
  const over = useGame((s) => s.gameOver);
  const [busy, setBusy] = useState(false);
  // El resto de la pantalla (estadísticas, botones) entra cuando el podio termina de revelarse.
  const [revealed, setRevealed] = useState(false);

  if (!snapshot) return null;
  if (!over) {
    return (
      <main className="mx-auto w-full max-w-3xl space-y-3 px-4 pt-6" data-testid="gameover-loading">
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-56" />
      </main>
    );
  }

  const isHost = snapshot.hostId === snapshot.selfId;
  const nick = (id: string) => snapshot.players.find((p) => p.id === id)?.nickname ?? '?';
  const player = (id: string) => snapshot.players.find((p) => p.id === id);
  const rest = over.ranking.filter((r) => r.rank > 3);
  const catLabel = (id: string) => {
    const c = snapshot.settings.categories.find((x) => x.id === id);
    return c ? categoryLabel(c, lang) : id;
  };

  const timesLabel = (n: number) => (n === 1 ? t('over.timesOne') : t('over.times', { n }));

  const self = snapshot.players.find((p) => p.id === snapshot.selfId);
  const voters = snapshot.players.filter((p) => p.role === 'player' && p.connected);
  const wantCount = voters.filter((p) => p.wantsRematch).length;
  const iWant = !!self?.wantsRematch;
  const series = snapshot.players
    .filter((p) => p.wins > 0)
    .sort((a, b) => b.wins - a.wins || a.joinedAt - b.joinedAt);
  const winsLabel = (n: number) => (n === 1 ? t('over.winsOne') : t('over.wins', { n }));

  /** Anfitrión: arranca otra partida ya. Resto: pide (o retira) la revancha. */
  async function rematch() {
    setBusy(true);
    const res = isHost
      ? await emitAck('game:start', {})
      : await emitAck('game:rematch', { want: !iWant });
    setBusy(false);
    if (!res.ok) toast.error(errorMessage(res));
  }

  async function backToLobby() {
    const res = await emitAck('game:lobby', {});
    if (!res.ok) toast.error(errorMessage(res));
  }

  function leave() {
    leaveRoom();
    navigate('/');
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-24 pt-2">
      <h1 className="relative z-10 mb-4 text-center text-hero font-extrabold">{t('over.title')}</h1>

      <PodiumStage
        ranking={over.ranking}
        player={player}
        nick={nick}
        onDone={() => setRevealed(true)}
      />

      <motion.div
        initial={false}
        animate={revealed ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
        transition={{ duration: 0.32, ease }}
        data-testid="gameover-after"
      >
        {rest.length > 0 && (
          <Card className="mb-6 p-0">
            <ol className="divide-y divide-border" data-testid="ranking-rest">
              {rest.map((r) => (
                <li key={r.playerId} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="w-6 text-muted tabular-nums">{r.rank}</span>
                  <span className="flex-1 truncate">{nick(r.playerId)}</span>
                  <span className="font-semibold tabular-nums">{r.score}</span>
                </li>
              ))}
            </ol>
          </Card>
        )}

        {snapshot.gamesPlayed >= 2 && series.length > 0 && (
          <Card className="mb-6" data-testid="series">
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <h2 className="flex items-center gap-2 text-lg font-extrabold">
                <Trophy className="h-5 w-5 text-warning" aria-hidden />
                {t('over.series')}
              </h2>
              <span className="text-xs text-muted">
                {t('over.seriesGame', { n: snapshot.gamesPlayed })}
              </span>
            </div>
            <ol className="divide-y divide-border">
              {series.map((p) => (
                <li
                  key={p.id}
                  data-testid={`series-${p.id}`}
                  className="flex items-center gap-3 py-2 text-sm"
                >
                  <Avatar avatarId={p.avatarId} size={28} />
                  <span className="flex-1 truncate">{p.nickname}</span>
                  <span className="font-semibold tabular-nums">{winsLabel(p.wins)}</span>
                </li>
              ))}
            </ol>
          </Card>
        )}

        <section aria-labelledby="stats-title" className="mb-8">
          <h2 id="stats-title" className="mb-3 text-2xl font-extrabold">
            {t('over.stats')}
          </h2>
          <div className="grid gap-3 sm:grid-cols-3" data-testid="game-stats">
            <StatCard icon={Star} title={t('over.bestAnswer')} testId="stat-best">
              {over.stats.bestAnswers[0] ? (
                <>
                  <p className="hand text-3xl leading-none">{over.stats.bestAnswers[0].answer}</p>
                  <p className="text-xs text-muted">
                    {nick(over.stats.bestAnswers[0].playerId)} ·{' '}
                    {catLabel(over.stats.bestAnswers[0].categoryId)} · +
                    {over.stats.bestAnswers[0].points}
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted">—</p>
              )}
            </StatCard>
            <StatCard icon={Medal} title={t('over.mostUnique')} testId="stat-unique">
              {over.stats.mostUnique ? (
                <>
                  <p className="hand text-3xl leading-none">
                    {nick(over.stats.mostUnique.playerId)}
                  </p>
                  <p className="text-xs text-muted">{timesLabel(over.stats.mostUnique.count)}</p>
                </>
              ) : (
                <p className="text-sm text-muted">—</p>
              )}
            </StatCard>
            <StatCard icon={Hand} title={t('over.mostStops')} testId="stat-stops">
              {over.stats.mostStops ? (
                <>
                  <p className="hand text-3xl leading-none">
                    {nick(over.stats.mostStops.playerId)}
                  </p>
                  <p className="text-xs text-muted">{timesLabel(over.stats.mostStops.count)}</p>
                </>
              ) : (
                <p className="text-sm text-muted">—</p>
              )}
            </StatCard>
          </div>
        </section>

        <div className="mb-6">
          <ReactionBar />
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            size="lg"
            variant={!isHost && iWant ? 'secondary' : 'primary'}
            data-testid="gameover-rematch"
            aria-pressed={isHost ? undefined : iWant}
            loading={busy}
            disabled={self?.role !== 'player'}
            onClick={() => void rematch()}
          >
            <RotateCcw className="h-4 w-4" aria-hidden />
            {isHost ? t('over.rematch') : iWant ? t('over.cancelRematch') : t('over.wantRematch')}
          </Button>
          {isHost && (
            <Button
              size="lg"
              variant="secondary"
              data-testid="gameover-lobby"
              onClick={() => void backToLobby()}
            >
              <DoorOpen className="h-4 w-4" aria-hidden />
              {t('over.toLobby')}
            </Button>
          )}
          <Button size="lg" variant="secondary" data-testid="gameover-leave" onClick={leave}>
            <LogOut className="h-4 w-4" aria-hidden />
            {t('over.leave')}
          </Button>
        </div>
        <p
          className="mt-3 text-center text-xs text-muted"
          role="status"
          data-testid="gameover-rematch-count"
        >
          {wantCount > 0
            ? t('over.rematchCount', { n: wantCount, total: voters.length })
            : !isHost
              ? t('over.waitHost')
              : ''}
        </p>
      </motion.div>
    </main>
  );
}

function StatCard({
  icon: Icon,
  title,
  testId,
  children,
}: {
  icon: typeof Star;
  title: string;
  testId: string;
  children: React.ReactNode;
}) {
  return (
    <Card className="space-y-2 border-dashed p-4" data-testid={testId}>
      <p className="label-caps flex items-center gap-1.5">
        <Icon className="h-3.5 w-3.5" aria-hidden />
        {title}
      </p>
      {children}
    </Card>
  );
}

type RankRow = { playerId: string; score: number; rank: number };

/**
 * Podio revelado por turnos, estilo concurso: 3.º, 2.º, redoble y el 1.º bajo el
 * reflector. Cada entrada dura < 800 ms; las pausas entre ellas dan el suspenso.
 * Con "reducir movimiento" (o al tocar "Saltar") se muestra todo de una vez.
 */
function PodiumStage({
  ranking,
  player,
  nick,
  onDone,
}: {
  ranking: RankRow[];
  player: (id: string) => PlayerPublic | undefined;
  nick: (id: string) => string;
  onDone: () => void;
}) {
  const t = useT();
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const podium = ranking.filter((r) => r.rank <= 3);
  const places = [...new Set(podium.map((r) => r.rank))].sort((a, b) => b - a); // p. ej. [3, 2, 1]
  // Lugar más alto ya revelado: 4 = ninguno todavía.
  const [upTo, setUpTo] = useState(4);
  const [drum, setDrum] = useState(false);
  const [done, setDone] = useState(false);
  const timers = useRef<number[]>([]);
  const doneRef = useRef(onDone);
  doneRef.current = onDone;

  const finish = () => {
    timers.current.forEach((id) => window.clearTimeout(id));
    timers.current = [];
    setDrum(false);
    setUpTo(1);
    setDone(true);
    doneRef.current();
  };

  useEffect(() => {
    if (reduced) {
      finish();
      return;
    }
    const at = (ms: number, fn: () => void) => timers.current.push(window.setTimeout(fn, ms));
    let tAt = 500;
    for (const place of places) {
      if (place === 1) {
        at(tAt, () => {
          setDrum(true);
          sfx.drum();
        });
        tAt += 1100;
        at(tAt, () => {
          setDrum(false);
          setUpTo(1);
          sfx.win();
          vibrate([60, 40, 90]);
        });
        tAt += 1000;
      } else {
        at(tAt, () => {
          setUpTo(place);
          sfx.reveal(place);
          vibrate(30);
        });
        tAt += 1100;
      }
    }
    at(tAt, () => {
      setDone(true);
      doneRef.current();
    });
    return () => {
      timers.current.forEach((id) => window.clearTimeout(id));
      timers.current = [];
    };
    // Se programa una sola vez por podio.
  }, [reduced]);

  // Orden visual: 2.º · 1.º · 3.º (los empates se muestran en su puesto).
  const ordered = [
    ...podium.filter((r) => r.rank === 2),
    ...podium.filter((r) => r.rank === 1),
    ...podium.filter((r) => r.rank === 3),
  ];
  const winnerShown = upTo <= 1;
  const current = podium.filter((r) => r.rank === upTo);
  const caption = drum
    ? t('over.drumroll')
    : current.length > 0 && !done
      ? `${t(`over.place${upTo}` as 'over.place1')} · ${current.map((r) => nick(r.playerId)).join(', ')}`
      : '';

  return (
    <section className="relative mb-8 overflow-x-clip" aria-labelledby="podium-caption">
      {winnerShown && <Confetti />}
      <p
        id="podium-caption"
        className="label-caps mb-2 h-5 text-center"
        aria-live="polite"
        data-testid="podium-caption"
      >
        {caption}
      </p>
      <div
        className="relative flex items-end justify-center gap-3"
        data-testid="podium"
        data-revealed={done || undefined}
      >
        {ordered.map((r) => {
          const p = player(r.playerId);
          const shown = r.rank >= upTo;
          const isFirst = r.rank === 1;
          return (
            <div
              key={r.playerId}
              className={cn(
                'relative flex w-28 flex-col items-center gap-2 transition-opacity duration-move ease-ink sm:w-40',
                drum && !isFirst && 'opacity-50',
              )}
              data-testid={`podium-${r.rank}-${r.playerId}`}
            >
              {/* Reflector y rayos: solo para el 1.º, al ser revelado. */}
              <AnimatePresence>
                {isFirst && shown && (
                  <>
                    <motion.div
                      key="beam"
                      aria-hidden
                      className="spotlight-beam pointer-events-none absolute -top-16 bottom-0 left-1/2 w-56 -translate-x-1/2"
                      initial={{ opacity: 0, rotate: -18 }}
                      animate={{ opacity: 1, rotate: 0 }}
                      transition={{ duration: 0.6, ease }}
                      style={{ transformOrigin: '50% 0%' }}
                    />
                    <motion.div
                      key="rays"
                      aria-hidden
                      className="winner-rays pointer-events-none absolute left-1/2 top-4 h-52 w-52 -translate-x-1/2"
                      initial={{ opacity: 0, scale: 0.6 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ duration: 0.5, ease }}
                    />
                  </>
                )}
              </AnimatePresence>

              <motion.div
                className="relative flex flex-col items-center gap-2"
                initial={false}
                animate={shown ? { opacity: 1, y: 0 } : { opacity: 0, y: -48 }}
                transition={{ type: 'spring', stiffness: 520, damping: 26, delay: 0.18 }}
              >
                {isFirst && (
                  <motion.span
                    initial={false}
                    animate={shown ? { y: 0, rotate: 0 } : { y: -30, rotate: -20 }}
                    transition={{ type: 'spring', stiffness: 600, damping: 18, delay: 0.45 }}
                  >
                    <Crown className="h-8 w-8 text-brand" aria-hidden />
                  </motion.span>
                )}
                {p && (
                  <Avatar avatarId={p.avatarId} size={isFirst ? 88 : 64} variant="transparent" />
                )}
                <p className="relative max-w-full font-display text-base font-extrabold">
                  <span className="block truncate">{nick(r.playerId)}</span>
                  {isFirst && shown && (
                    <Scribble className="absolute -bottom-1.5 left-0 h-2 text-brand" delay={0.6} />
                  )}
                </p>
              </motion.div>

              {/* Cajón: contorno punteado mientras espera; se llena de abajo hacia arriba. */}
              <div
                className={cn(
                  'relative w-full rounded-t-[10px] border-2 border-b-0 border-dashed border-text/30',
                  heights[r.rank] ?? 'h-16',
                )}
              >
                <motion.div
                  className={cn(
                    'absolute inset-0 flex flex-col items-center justify-start rounded-t-[8px] border-2 border-b-0 border-text pt-3',
                    tones[r.rank] ?? 'bg-border',
                  )}
                  style={{ transformOrigin: '50% 100%' }}
                  initial={false}
                  animate={shown ? { scaleY: 1, opacity: 1 } : { scaleY: 0, opacity: 0 }}
                  transition={{ duration: 0.42, ease }}
                >
                  <span className="font-display text-4xl font-extrabold">{r.rank}</span>
                  <span
                    className="text-sm font-semibold tabular-nums"
                    data-testid={`podium-score-${r.playerId}`}
                  >
                    {shown ? <CountUp from={0} to={r.score} durationMs={700} /> : r.score}
                  </span>
                  {isFirst && shown && (
                    <Stamp
                      tone="brand"
                      delay={0.75}
                      // Sobre el cajón amarillo el tomate fijo da contraste también en modo oscuro.
                      className="mt-2 !border-[#B3261E] !bg-[#FBF6EA]/70 !text-[#B3261E]"
                    >
                      {t('over.champion')}
                    </Stamp>
                  )}
                </motion.div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="h-0.5 w-full bg-text/80" aria-hidden />
      {!done && (
        <div className="mt-2 text-center">
          <button
            type="button"
            className="text-xs font-semibold text-muted underline-offset-4 hover:text-text hover:underline"
            onClick={finish}
            data-testid="podium-skip"
          >
            {t('over.skip')}
          </button>
        </div>
      )}
    </section>
  );
}
