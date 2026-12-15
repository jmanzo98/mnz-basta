import { motion } from 'framer-motion';
import { Crown, LogOut, RotateCcw, Star, Hand, Medal } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Confetti } from '../components/Confetti';
import { ReactionBar } from '../components/Reactions';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Scribble } from '../components/ui/Scribble';
import { Skeleton } from '../components/ui/Skeleton';
import { categoryLabel } from '../lib/categories';
import { cn } from '../lib/cn';
import { errorMessage, leaveRoom } from '../lib/connection';
import { useLang, useT } from '../lib/i18n';
import { emitAck } from '../lib/socket';
import { useGame } from '../store/game';
import { toast } from '../store/toasts';
import { sfx, vibrate } from '../lib/sound';

const heights: Record<number, string> = { 1: 'h-36', 2: 'h-28', 3: 'h-20' };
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
  const hasResult = Boolean(over);
  useEffect(() => {
    if (!hasResult) return;
    sfx.win();
    vibrate([60, 40, 60]);
  }, [hasResult]);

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
  const podium = over.ranking.filter((r) => r.rank <= 3);
  // Orden visual: 2.º · 1.º · 3.º (los empates se muestran en su puesto).
  const ordered = [
    ...podium.filter((r) => r.rank === 2),
    ...podium.filter((r) => r.rank === 1),
    ...podium.filter((r) => r.rank === 3),
  ];
  const rest = over.ranking.filter((r) => r.rank > 3);
  const catLabel = (id: string) => {
    const c = snapshot.settings.categories.find((x) => x.id === id);
    return c ? categoryLabel(c, lang) : id;
  };

  async function rematch() {
    setBusy(true);
    const res = await emitAck('game:start', {});
    setBusy(false);
    if (!res.ok) toast.error(errorMessage(res));
  }

  function leave() {
    leaveRoom();
    navigate('/');
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-4 pb-24 pt-2">
      <Confetti />
      <h1 className="mb-8 text-center text-hero font-extrabold">{t('over.title')}</h1>

      <div className="mb-8 flex items-end justify-center gap-3" data-testid="podium">
        {ordered.map((r, i) => {
          const p = player(r.playerId);
          return (
            <motion.div
              key={r.playerId}
              initial={{ opacity: 0, y: 32 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                delay: 0.12 * (3 - r.rank) + i * 0.04,
                type: 'spring',
                stiffness: 420,
                damping: 36,
              }}
              className="flex w-28 flex-col items-center gap-2 sm:w-36"
              data-testid={`podium-${r.rank}-${r.playerId}`}
            >
              {r.rank === 1 && <Crown className="h-7 w-7 text-brand" aria-hidden />}
              {p && (
                <Avatar avatarId={p.avatarId} size={r.rank === 1 ? 80 : 64} variant="transparent" />
              )}
              <p className="relative max-w-full font-display text-base font-extrabold">
                <span className="block truncate">{nick(r.playerId)}</span>
                {r.rank === 1 && (
                  <Scribble className="absolute -bottom-1.5 left-0 h-2 text-brand" delay={0.7} />
                )}
              </p>
              <div
                className={cn(
                  'flex w-full flex-col items-center justify-start rounded-t-[10px] border-2 border-b-0 border-text pt-3',
                  heights[r.rank] ?? 'h-16',
                  tones[r.rank] ?? 'bg-border',
                )}
              >
                <span className="font-display text-4xl font-extrabold">{r.rank}</span>
                <span
                  className="text-sm font-semibold tabular-nums"
                  data-testid={`podium-score-${r.playerId}`}
                >
                  {r.score}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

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
                <p className="hand text-3xl leading-none">{nick(over.stats.mostUnique.playerId)}</p>
                <p className="text-xs text-muted">
                  {t('over.times', { n: over.stats.mostUnique.count })}
                </p>
              </>
            ) : (
              <p className="text-sm text-muted">—</p>
            )}
          </StatCard>
          <StatCard icon={Hand} title={t('over.mostStops')} testId="stat-stops">
            {over.stats.mostStops ? (
              <>
                <p className="hand text-3xl leading-none">{nick(over.stats.mostStops.playerId)}</p>
                <p className="text-xs text-muted">
                  {t('over.times', { n: over.stats.mostStops.count })}
                </p>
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
          data-testid="gameover-rematch"
          disabled={!isHost}
          loading={busy}
          onClick={() => void rematch()}
        >
          <RotateCcw className="h-4 w-4" aria-hidden />
          {t('over.rematch')}
        </Button>
        <Button size="lg" variant="secondary" data-testid="gameover-leave" onClick={leave}>
          <LogOut className="h-4 w-4" aria-hidden />
          {t('over.leave')}
        </Button>
      </div>
      {!isHost && <p className="mt-3 text-center text-xs text-muted">{t('over.waitHost')}</p>}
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
