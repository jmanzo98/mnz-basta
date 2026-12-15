import { LIMITS, RoomCodeSchema, type GuestProfile, type PublicRoomInfo } from '@basta/shared';
import { Lock, LogIn, Plus, Search, Users, Zap } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { AvatarPicker } from '../components/AvatarPicker';
import { HowToPlay } from '../components/HowToPlay';
import { Logo } from '../components/Logo';
import { InstallPrompt } from '../components/InstallPrompt';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Skeleton } from '../components/ui/Skeleton';
import { api } from '../lib/api';
import { loadProfile, saveProfileLocal } from '../lib/guest';
import { useT } from '../lib/i18n';
import { toast } from '../store/toasts';

export default function Home() {
  const t = useT();
  const navigate = useNavigate();
  const [profile, setProfile] = useState<GuestProfile>(loadProfile);
  const [nickError, setNickError] = useState<string>();
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState<string>();
  const [rooms, setRooms] = useState<PublicRoomInfo[] | null>(null);
  const [roomsError, setRoomsError] = useState(false);
  const [filter, setFilter] = useState('');
  const [quickBusy, setQuickBusy] = useState(false);
  const nickRef = useRef<HTMLInputElement>(null);

  const update = (patch: Partial<GuestProfile>) => {
    const next = { ...profile, ...patch };
    setProfile(next);
    saveProfileLocal(next);
  };

  const loadRooms = useCallback(async () => {
    try {
      setRooms(await api.listRooms());
      setRoomsError(false);
    } catch {
      setRoomsError(true);
      setRooms((r) => r ?? []);
    }
  }, []);

  useEffect(() => {
    void loadRooms();
    const id = setInterval(() => void loadRooms(), 5000);
    return () => clearInterval(id);
  }, [loadRooms]);

  /** Valida apodo y sincroniza el perfil con el servidor (best effort). */
  function prepare(): boolean {
    if (!profile.nickname.trim()) {
      setNickError(t('home.nicknameRequired'));
      nickRef.current?.focus();
      return false;
    }
    setNickError(undefined);
    api.saveProfile({ ...profile, nickname: profile.nickname.trim() }).catch(() => undefined);
    return true;
  }

  function join(e: FormEvent) {
    e.preventDefault();
    if (!prepare()) return;
    const parsed = RoomCodeSchema.safeParse(code);
    if (!parsed.success) {
      setCodeError(t('home.codeInvalid'));
      return;
    }
    navigate(`/room/${parsed.data}`);
  }

  async function quick() {
    if (!prepare()) return;
    setQuickBusy(true);
    try {
      const { code: c } = await api.quickRoom();
      navigate(`/room/${c}`);
    } catch {
      toast.info(t('home.noQuickRoom'));
    } finally {
      setQuickBusy(false);
    }
  }

  function openRoom(room: PublicRoomInfo) {
    if (!prepare()) return;
    navigate(`/room/${room.code}`);
  }

  const q = filter.trim().toLowerCase();
  const visible = (rooms ?? []).filter(
    (r) => !q || r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q),
  );

  return (
    <main className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6">
      <div className="mb-10 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <Logo className="text-hero" />
        <div className="flex flex-col items-start gap-1 sm:items-end">
          <p className="max-w-xs text-base font-semibold text-muted sm:text-right">
            {t('home.tagline')}
          </p>
          <HowToPlay />
        </div>
      </div>
      <InstallPrompt />

      <div className="grid gap-6 md:grid-cols-[minmax(0,380px)_1fr]">
        <Card className="relative space-y-5 self-start pl-9 shadow-sheet">
          <span aria-hidden className="absolute inset-y-0 left-6 w-0.5 bg-margin" />
          <h2 className="text-2xl font-extrabold">{t('home.sheetTitle')}</h2>
          <Input
            ref={nickRef}
            label={t('home.nickname')}
            data-testid="home-nickname"
            maxLength={LIMITS.nicknameMax}
            autoComplete="nickname"
            value={profile.nickname}
            error={nickError}
            onChange={(e) => {
              update({ nickname: e.target.value });
              if (nickError) setNickError(undefined);
            }}
          />
          <AvatarPicker
            selectedId={profile.avatarId}
            onSelect={(avatarId) => update({ avatarId })}
          />

          <div className="space-y-3 border-t-2 border-dashed border-border pt-5">
            <Button
              size="lg"
              className="w-full"
              data-testid="create-room"
              onClick={() => prepare() && navigate('/create')}
            >
              <Plus className="h-5 w-5" aria-hidden />
              {t('home.create')}
            </Button>
            <Button
              size="lg"
              variant="secondary"
              className="w-full"
              data-testid="quick-play"
              loading={quickBusy}
              onClick={() => void quick()}
            >
              <Zap className="h-5 w-5" aria-hidden />
              {t('home.quick')}
            </Button>
            <form onSubmit={join} className="flex items-start gap-2">
              <Input
                label={t('home.joinCode')}
                hideLabel
                placeholder={t('home.joinCode')}
                data-testid="join-code"
                maxLength={LIMITS.roomCodeLength}
                autoCapitalize="characters"
                autoComplete="off"
                className="flex-1"
                value={code}
                error={codeError}
                onChange={(e) => {
                  setCode(e.target.value.toUpperCase());
                  setCodeError(undefined);
                }}
              />
              <Button type="submit" variant="secondary" data-testid="join-submit">
                <LogIn className="h-4 w-4" aria-hidden />
                {t('home.join')}
              </Button>
            </form>
          </div>
        </Card>

        <section aria-labelledby="rooms-title" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="rooms-title" className="text-2xl font-extrabold">
              {t('home.publicRooms')}
            </h2>
            <div className="relative w-full sm:w-56">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden
              />
              <input
                aria-label={t('home.filter')}
                placeholder={t('home.filter')}
                data-testid="rooms-filter"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                className="h-10 w-full rounded-[10px] border-2 border-text/60 bg-surface pl-9 pr-3 text-base font-semibold focus:border-accent sm:text-sm"
              />
            </div>
          </div>

          <div
            data-testid="rooms-list"
            className="card sheet-lined divide-y-2 divide-dashed divide-border overflow-hidden"
          >
            {rooms === null ? (
              <>
                <Skeleton className="m-3 h-12" />
                <Skeleton className="m-3 h-12" />
                <Skeleton className="m-3 h-12" />
              </>
            ) : visible.length === 0 ? (
              <div className="px-6 py-12 text-center" data-testid="rooms-empty">
                <p className="hand text-3xl leading-tight text-text">
                  {roomsError ? t('home.roomsError') : t('home.noRooms')}
                </p>
                <p className="mt-2 text-sm text-muted">{t('home.noRoomsHint')}</p>
              </div>
            ) : (
              visible.map((r) => (
                <div
                  key={r.code}
                  className="flex items-center gap-3 bg-surface/70 px-4 py-3"
                  data-testid={`room-row-${r.code}`}
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1.5 truncate font-display text-lg font-extrabold">
                      {r.hasPassword && (
                        <Lock className="h-3.5 w-3.5 text-muted" aria-label={t('home.locked')} />
                      )}
                      {r.name}
                    </p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                      <span className="inline-flex items-center gap-1">
                        <Users className="h-3.5 w-3.5" aria-hidden />
                        {r.players}/{r.maxPlayers}
                      </span>
                      <span
                        className={
                          r.phase === 'LOBBY' ? 'font-bold text-success' : 'font-bold text-warning'
                        }
                      >
                        {r.phase === 'LOBBY' ? t('home.waiting') : t('home.playing')}
                      </span>
                      <span>{t('home.categoriesCount', { n: r.categories })}</span>
                      <span className="font-mono font-bold tracking-wider text-text">{r.code}</span>
                    </p>
                  </div>
                  <Button size="sm" data-testid={`room-join-${r.code}`} onClick={() => openRoom(r)}>
                    {t('home.join')}
                  </Button>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
