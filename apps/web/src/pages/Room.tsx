import { RoomCodeSchema } from '@basta/shared';
import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FloatingReactions } from '../components/Reactions';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Skeleton } from '../components/ui/Skeleton';
import { errorMessage, getSession, joinRoom, leaveRoom } from '../lib/connection';
import { useT } from '../lib/i18n';
import Countdown from '../screens/Countdown';
import Game from '../screens/Game';
import GameOver from '../screens/GameOver';
import LetterDraw from '../screens/LetterDraw';
import Lobby from '../screens/Lobby';
import Results from '../screens/Results';
import Validation from '../screens/Validation';
import { useGame } from '../store/game';
import { toast } from '../store/toasts';

type Status = 'joining' | 'ready' | 'password';

export default function Room() {
  const t = useT();
  const navigate = useNavigate();
  const params = useParams();
  const parsed = RoomCodeSchema.safeParse(params.code ?? '');
  const code = parsed.success ? parsed.data : null;
  const snapshot = useGame((s) => s.snapshot);
  const kicked = useGame((s) => s.kicked);
  const [status, setStatus] = useState<Status>(snapshot?.code === code ? 'ready' : 'joining');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [wasIn, setWasIn] = useState(false);

  async function attempt(pw?: string) {
    if (!code) return;
    setBusy(true);
    const res = await joinRoom(code, pw);
    setBusy(false);
    if (res.ok) {
      setStatus('ready');
    } else if (res.code === 'WRONG_PASSWORD') {
      if (pw) toast.error(errorMessage(res));
      setStatus('password');
    } else {
      toast.error(errorMessage(res));
      navigate('/', { replace: true });
    }
  }

  useEffect(() => {
    if (!code) {
      navigate('/', { replace: true });
      return;
    }
    const current = useGame.getState().snapshot;
    if (current?.code === code) {
      setStatus('ready');
      return;
    }
    if (current) leaveRoom();
    // Tras recargar, la contraseña vive en sessionStorage para reentrar sin pedirla.
    const session = getSession();
    void attempt(session?.code === code ? session.password : undefined);
  }, [code]);

  // Si ya estábamos dentro y la sala desaparece (expulsión, sala cerrada), volvemos al inicio.
  useEffect(() => {
    if (snapshot) setWasIn(true);
    else if (wasIn) navigate('/', { replace: true });
  }, [snapshot, wasIn, navigate]);

  useEffect(() => {
    if (kicked) navigate('/', { replace: true });
  }, [kicked, navigate]);

  if (!code) return null;

  if (status === 'password') {
    const submit = (e: FormEvent) => {
      e.preventDefault();
      if (password) void attempt(password);
    };
    return (
      <main className="mx-auto max-w-sm px-4 pt-10">
        <Card>
          <form onSubmit={submit} className="space-y-4">
            <h1 className="text-lg font-bold">{t('room.passwordTitle')}</h1>
            <p className="text-sm text-muted">{t('room.passwordHint', { code })}</p>
            <Input
              label={t('settings.password')}
              type="password"
              data-testid="room-password"
              autoComplete="off"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <div className="flex gap-2">
              <Button
                type="submit"
                data-testid="room-password-submit"
                loading={busy}
                disabled={!password}
              >
                {t('home.join')}
              </Button>
              <Button
                variant="ghost"
                data-testid="room-password-cancel"
                onClick={() => navigate('/')}
              >
                {t('common.back')}
              </Button>
            </div>
          </form>
        </Card>
      </main>
    );
  }

  if (status === 'joining' || !snapshot) {
    return (
      <main className="mx-auto max-w-3xl space-y-3 px-4 pt-8" data-testid="room-loading" aria-busy>
        <Skeleton className="h-16" />
        <Skeleton className="h-32" />
        <Skeleton className="h-32" />
        <span className="sr-only">{t('room.joining', { code: code })}</span>
      </main>
    );
  }

  return (
    <div data-testid={`phase-${snapshot.phase}`} data-phase={snapshot.phase}>
      <PhaseScreen phase={snapshot.phase} />
      <FloatingReactions />
    </div>
  );
}

function PhaseScreen({ phase }: { phase: string }) {
  switch (phase) {
    case 'LOBBY':
      return <Lobby />;
    case 'COUNTDOWN':
      return <Countdown />;
    case 'LETTER_DRAW':
      return <LetterDraw />;
    case 'PLAYING':
    case 'STOP_GRACE':
      return <Game />;
    case 'VALIDATING':
      return <Validation />;
    case 'ROUND_RESULTS':
      return <Results />;
    case 'GAME_OVER':
      return <GameOver />;
    default:
      return null;
  }
}
