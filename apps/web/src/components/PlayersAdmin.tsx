import { MessageCircleOff, Shield, UserX, Users } from 'lucide-react';
import { useState } from 'react';
import { cn } from '../lib/cn';
import { errorMessage } from '../lib/connection';
import { useT } from '../lib/i18n';
import { emitAck } from '../lib/socket';
import { useGame } from '../store/game';
import { toast } from '../store/toasts';
import { Avatar } from './ui/Avatar';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';

const IN_GAME = new Set([
  'COUNTDOWN',
  'LETTER_DRAW',
  'PLAYING',
  'STOP_GRACE',
  'VALIDATING',
  'ROUND_RESULTS',
  'GAME_OVER',
]);

/**
 * Solo anfitrión: durante la partida puede silenciar, pasar el mando o expulsar a un
 * jugador sin tener que terminar la partida. Expulsar pide una segunda confirmación.
 */
export function PlayersAdmin() {
  const t = useT();
  const snapshot = useGame((s) => s.snapshot);
  const [open, setOpen] = useState(false);
  const [sure, setSure] = useState<string | null>(null);

  if (!snapshot || snapshot.hostId !== snapshot.selfId || !IN_GAME.has(snapshot.phase)) {
    return null;
  }
  const others = snapshot.players.filter((p) => p.id !== snapshot.selfId);

  async function run(p: Promise<{ ok: boolean; code?: string; message?: string }>) {
    const res = await p;
    if (!res.ok)
      toast.error(errorMessage({ code: res.code ?? 'INTERNAL', message: res.message ?? '' }));
  }

  function close() {
    setOpen(false);
    setSure(null);
  }

  return (
    <>
      <button
        type="button"
        data-testid="players-admin"
        onClick={() => setOpen(true)}
        className="inline-flex h-10 items-center gap-1.5 rounded-[10px] px-2.5 text-xs font-bold text-muted hover:bg-border/40 hover:text-text"
      >
        <Users className="h-4 w-4" aria-hidden />
        <span className="hidden sm:inline">{t('admin.button')}</span>
        <span className="sr-only sm:hidden">{t('admin.button')}</span>
      </button>
      <Modal open={open} title={t('admin.title')} onClose={close} testId="admin-modal">
        <p className="mb-3 text-sm text-muted">{t('admin.hint')}</p>
        {others.length === 0 ? (
          <p className="text-sm text-muted">{t('admin.empty')}</p>
        ) : (
          <ul className="space-y-2">
            {others.map((p) => (
              <li
                key={p.id}
                data-testid={`admin-${p.id}`}
                className={cn('flex items-center gap-3 rounded-[10px] border-2 border-border p-2')}
              >
                <Avatar avatarId={p.avatarId} size={34} />
                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {p.nickname}
                  {p.muted && <span className="chip ml-2 text-warning">{t('lobby.muted')}</span>}
                </span>
                <button
                  type="button"
                  data-testid={`admin-mute-${p.id}`}
                  aria-pressed={p.muted}
                  aria-label={
                    p.muted
                      ? t('lobby.unmute', { name: p.nickname })
                      : t('lobby.mute', { name: p.nickname })
                  }
                  title={
                    p.muted
                      ? t('lobby.unmute', { name: p.nickname })
                      : t('lobby.mute', { name: p.nickname })
                  }
                  onClick={() =>
                    void run(emitAck('host:mute', { playerId: p.id, muted: !p.muted }))
                  }
                  className={cn(
                    'rounded-xl p-2 hover:bg-border/40',
                    p.muted ? 'text-warning' : 'text-muted',
                  )}
                >
                  <MessageCircleOff className="h-4 w-4" aria-hidden />
                </button>
                {p.connected && (
                  <button
                    type="button"
                    data-testid={`admin-transfer-${p.id}`}
                    aria-label={t('lobby.transfer', { name: p.nickname })}
                    title={t('lobby.transfer', { name: p.nickname })}
                    onClick={() => void run(emitAck('host:transfer', { playerId: p.id }))}
                    className="rounded-xl p-2 text-muted hover:bg-border/40"
                  >
                    <Shield className="h-4 w-4" aria-hidden />
                  </button>
                )}
                {sure === p.id ? (
                  <Button
                    variant="danger"
                    size="sm"
                    data-testid={`admin-kick-confirm-${p.id}`}
                    onClick={() => {
                      setSure(null);
                      void run(emitAck('host:kick', { playerId: p.id }));
                    }}
                  >
                    {t('admin.sure')}
                  </Button>
                ) : (
                  <button
                    type="button"
                    data-testid={`admin-kick-${p.id}`}
                    aria-label={t('lobby.kick', { name: p.nickname })}
                    title={t('lobby.kick', { name: p.nickname })}
                    onClick={() => setSure(p.id)}
                    className="rounded-xl p-2 text-danger hover:bg-danger/10"
                  >
                    <UserX className="h-4 w-4" aria-hidden />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5 flex justify-end">
          <Button variant="secondary" onClick={close}>
            {t('admin.close')}
          </Button>
        </div>
      </Modal>
    </>
  );
}
