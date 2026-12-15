import { LIMITS, RoomCodeSchema, type GuestProfile } from '@basta/shared';
import { lazy, Suspense, useEffect, useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AvatarPicker } from '../components/AvatarPicker';
import { Logo } from '../components/Logo';
import { FloatingReactions } from '../components/Reactions';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Skeleton } from '../components/ui/Skeleton';
import { api } from '../lib/api';
import { loadProfile, saveProfileLocal } from '../lib/guest';
import { errorMessage, getSession, joinRoom, leaveRoom } from '../lib/connection';
import { useT } from '../lib/i18n';
import Lobby from '../screens/Lobby';
import { useGame } from '../store/game';
import { toast } from '../store/toasts';

// Las pantallas de partida se descargan al llegar a ellas: el inicio y el lobby pesan menos.
const Countdown = lazy(() => import('../screens/Countdown'));
const Game = lazy(() => import('../screens/Game'));
const GameOver = lazy(() => import('../screens/GameOver'));
const LetterDraw = lazy(() => import('../screens/LetterDraw'));
const Results = lazy(() => import('../screens/Results'));
const Validation = lazy(() => import('../screens/Validation'));

type Status = 'joining' | 'ready' | 'password' | 'invite';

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
  const [profile, setProfile] = useState<GuestProfile>(loadProfile);
  const [nickError, setNickError] = useState<string>();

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
    // Visitante nuevo (sin apodo): primero se presenta, después entra.
    if (!loadProfile().nickname.trim()) {
      setStatus('invite');
      return;
    }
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

  if (status === 'invite') {
    const submit = (e: FormEvent) => {
      e.preventDefault();
      const nickname = profile.nickname.trim();
      if (!nickname) {
        setNickError(t('home.nicknameRequired'));
        return;
      }
      const next = { ...profile, nickname };
      saveProfileLocal(next);
      api.saveProfile(next).catch(() => undefined);
      setStatus('joining');
      void attempt();
    };
    return (
      <main className="mx-auto max-w-sm px-4 pb-10 pt-8" data-testid="invite-screen">
        <div className="mb-6 text-center">
          <Logo className="text-5xl" />
        </div>
        <Card>
          <form onSubmit={submit} className="space-y-5">
            <div>
              <h1 className="text-3xl font-extrabold">{t('invite.title')}</h1>
              <p className="mt-1 text-sm text-muted">{t('invite.hint', { code })}</p>
            </div>
            <Input
              label={t('home.nickname')}
              data-testid="invite-nickname"
              maxLength={LIMITS.nicknameMax}
              autoComplete="nickname"
              autoFocus
              value={profile.nickname}
              error={nickError}
              onChange={(e) => {
                setProfile({ ...profile, nickname: e.target.value });
                if (nickError) setNickError(undefined);
              }}
            />
            <AvatarPicker
              selectedId={profile.avatarId}
              onSelect={(avatarId) => setProfile({ ...profile, avatarId })}
            />
            <Button type="submit" size="lg" className="w-full" data-testid="invite-join">
              {t('invite.join')}
            </Button>
            <Button
              variant="ghost"
              className="w-full"
              data-testid="invite-home"
              onClick={() => navigate('/')}
            >
              {t('invite.other')}
            </Button>
          </form>
        </Card>
      </main>
    );
  }

  if (status === 'password') {
    const submit = (e: FormEvent) => {
      e.preventDefault();
      if (password) void attempt(password);
    };
    return (
      <main className="mx-auto max-w-sm px-4 pt-10">
        <Card>
          <form onSubmit={submit} className="space-y-4">
            <h1 className="text-2xl font-extrabold">{t('room.passwordTitle')}</h1>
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
      <Suspense fallback={null}>
        <PhaseScreen phase={snapshot.phase} />
      </Suspense>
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
