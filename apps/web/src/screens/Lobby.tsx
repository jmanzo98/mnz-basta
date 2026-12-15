import {
  Check,
  Copy,
  Crown,
  QrCode,
  LogOut,
  MessageCircle,
  MessageCircleOff,
  Settings2,
  Shield,
  Trophy,
  UserX,
} from 'lucide-react';
import { useState, lazy, Suspense } from 'react';
import { useNavigate } from 'react-router-dom';
import { Chat } from '../components/Chat';
import { HowToPlay } from '../components/HowToPlay';
import { ShareModal } from '../components/ShareModal';
import { Avatar } from '../components/ui/Avatar';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Modal } from '../components/ui/Modal';
import { errorMessage, leaveRoom } from '../lib/connection';
import { useMediaQuery } from '../lib/hooks';
import { useT } from '../lib/i18n';
import {
  draftFromSnapshot,
  draftToPatch,
  validateDraft,
  type SettingsDraft,
} from '../lib/settingsDraft';
import { emitAck } from '../lib/socket';
import { cn } from '../lib/cn';
import { selectSelf, useGame } from '../store/game';
import { toast } from '../store/toasts';

const SettingsForm = lazy(() =>
  import('../components/settings/SettingsForm').then((m) => ({ default: m.SettingsForm })),
);

export default function Lobby() {
  const t = useT();
  const navigate = useNavigate();
  const snapshot = useGame((s) => s.snapshot);
  const unread = useGame((s) => s.chat.length);
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const [chatOpen, setChatOpen] = useState(false);
  const [seenChat, setSeenChat] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draft, setDraft] = useState<SettingsDraft | null>(null);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);

  if (!snapshot) return null;
  const self = selectSelf(snapshot);
  const isHost = snapshot.hostId === snapshot.selfId;
  const players = snapshot.players.filter((p) => p.role === 'player');
  const spectators = snapshot.players.filter((p) => p.role === 'spectator');
  const readyCount = players.filter((p) => p.ready).length;
  const canStart = isHost && readyCount >= 2;
  const link = `${window.location.origin}/room/${snapshot.code}`;
  const s = snapshot.settings;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success(t('lobby.copied'));
    } catch {
      toast.info(link);
    }
  }

  async function call(p: Promise<{ ok: boolean; code?: string; message?: string }>) {
    const res = await p;
    if (!res.ok)
      toast.error(errorMessage({ code: res.code ?? 'INTERNAL', message: res.message ?? '' }));
  }

  async function saveSettings() {
    if (!draft) return;
    setSaving(true);
    const res = await emitAck('room:updateSettings', { settings: draftToPatch(draft) });
    setSaving(false);
    if (res.ok) setSettingsOpen(false);
    else toast.error(errorMessage(res));
  }

  function leave() {
    leaveRoom();
    navigate('/');
  }

  const chatPanel = (
    <Card className="flex h-[28rem] flex-col p-4 lg:h-[34rem]" data-testid="chat-panel">
      <h2 className="mb-3 text-lg font-extrabold">{t('chat.title')}</h2>
      <div className="min-h-0 flex-1">
        <Chat />
      </div>
    </Card>
  );

  return (
    <main className="mx-auto grid w-full max-w-6xl gap-6 px-4 pb-24 pt-2 lg:grid-cols-[1fr_340px]">
      <ShareModal
        open={shareOpen}
        onClose={() => setShareOpen(false)}
        link={link}
        code={snapshot.code}
        roomName={s.name}
      />
      <div className="space-y-6">
        <Card className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="label-caps">{t('lobby.room')}</p>
            <h1 className="truncate text-3xl font-extrabold" data-testid="room-name">
              {s.name}
            </h1>
            <p className="mt-1 text-sm text-muted">
              {t('lobby.codeLabel')}{' '}
              <span
                className="font-mono text-base font-semibold tracking-widest text-text"
                data-testid="room-code"
              >
                {snapshot.code}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" data-testid="copy-link" onClick={() => void copyLink()}>
              {copied ? (
                <Check className="h-4 w-4 text-success" aria-hidden />
              ) : (
                <Copy className="h-4 w-4" aria-hidden />
              )}
              {t('lobby.copyLink')}
            </Button>
            <Button
              variant="secondary"
              data-testid="lobby-invite"
              onClick={() => setShareOpen(true)}
            >
              <QrCode className="h-4 w-4" aria-hidden />
              {t('share.button')}
            </Button>
            <HowToPlay className="inline-flex h-11 items-center gap-1.5 rounded-[10px] px-3 text-sm font-bold text-muted hover:bg-border/40 hover:text-text" />
            {isHost && (
              <Button
                variant="secondary"
                data-testid="lobby-settings"
                onClick={() => {
                  setDraft(draftFromSnapshot(s));
                  setSettingsOpen(true);
                }}
              >
                <Settings2 className="h-4 w-4" aria-hidden />
                {t('lobby.configure')}
              </Button>
            )}
          </div>
        </Card>

        <section aria-labelledby="players-title">
          <h2 id="players-title" className="mb-3 text-lg font-extrabold">
            {t('lobby.players', { n: players.length, max: s.maxPlayers })}
          </h2>
          <ul className="grid gap-2 sm:grid-cols-2" data-testid="player-list">
            {players.map((p) => (
              <li
                key={p.id}
                data-testid={`player-${p.id}`}
                data-ready={p.ready}
                className={cn('card flex items-center gap-3 p-3', !p.connected && 'opacity-60')}
              >
                <Avatar avatarId={p.avatarId} size={44} />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 truncate font-medium">
                    {p.isHost && (
                      <Crown
                        className="h-4 w-4 shrink-0 text-warning"
                        aria-label={t('lobby.host')}
                      />
                    )}
                    <span className="truncate" data-testid="player-name">
                      {p.nickname}
                    </span>
                    {p.id === snapshot.selfId && (
                      <span className="chip text-muted">{t('lobby.you')}</span>
                    )}
                    {p.wins > 0 && (
                      <span
                        className="chip shrink-0 gap-1 text-warning"
                        title={t('lobby.wins')}
                        data-testid={`wins-${p.id}`}
                      >
                        <Trophy className="h-3 w-3" aria-hidden />
                        <span aria-label={`${t('lobby.wins')}: ${p.wins}`}>{p.wins}</span>
                      </span>
                    )}
                  </p>
                  <p className={cn('text-xs', p.ready ? 'text-success' : 'text-muted')}>
                    {!p.connected
                      ? t('lobby.disconnected')
                      : p.ready
                        ? t('lobby.ready')
                        : t('lobby.notReady')}
                  </p>
                </div>
                {isHost && p.id !== snapshot.selfId && (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      data-testid={`host-mute-${p.id}`}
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
                        void call(emitAck('host:mute', { playerId: p.id, muted: !p.muted }))
                      }
                      className={cn(
                        'rounded-xl p-2 hover:bg-border/40',
                        p.muted ? 'text-warning' : 'text-muted',
                      )}
                    >
                      <MessageCircleOff className="h-4 w-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      data-testid={`host-transfer-${p.id}`}
                      aria-label={t('lobby.transfer', { name: p.nickname })}
                      title={t('lobby.transfer', { name: p.nickname })}
                      onClick={() => void call(emitAck('host:transfer', { playerId: p.id }))}
                      className="rounded-xl p-2 text-muted hover:bg-border/40"
                    >
                      <Shield className="h-4 w-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      data-testid={`host-kick-${p.id}`}
                      aria-label={t('lobby.kick', { name: p.nickname })}
                      title={t('lobby.kick', { name: p.nickname })}
                      onClick={() => void call(emitAck('host:kick', { playerId: p.id }))}
                      className="rounded-xl p-2 text-danger hover:bg-danger/10"
                    >
                      <UserX className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
          {spectators.length > 0 && (
            <p className="mt-3 text-xs text-muted" data-testid="spectators">
              {t('lobby.spectators', { n: spectators.length })}:{' '}
              {spectators.map((p) => p.nickname).join(', ')}
            </p>
          )}
        </section>

        <Card className="text-sm text-muted" data-testid="lobby-summary">
          {t('lobby.summary', {
            cats: s.categories.length,
            letters: s.letters.length,
            time: s.roundSeconds === null ? '∞' : `${s.roundSeconds}s`,
            end:
              s.end.mode === 'rounds'
                ? t(s.end.rounds === 1 ? 'settings.previewRound' : 'settings.previewRounds', {
                    n: s.end.rounds,
                  })
                : t('settings.previewPoints', { n: s.end.targetPoints }),
          })}
          {s.voteMode === 'anonymous' && (
            <span data-testid="lobby-anonymous">
              {' · '}
              {t('lobby.anonymousTag')}
            </span>
          )}
        </Card>

        <div className="flex flex-wrap items-center gap-3 pr-20 lg:pr-0">
          {self?.role === 'player' ? (
            <Button
              size="lg"
              variant={self.ready ? 'secondary' : 'primary'}
              data-testid="lobby-ready"
              aria-pressed={self.ready}
              onClick={() => void call(emitAck('player:ready', { ready: !self.ready }))}
            >
              {self.ready ? t('lobby.cancelReady') : t('lobby.setReady')}
            </Button>
          ) : (
            <p className="text-sm text-muted" data-testid="lobby-spectating">
              {t('lobby.spectatorNote')}
            </p>
          )}
          {isHost ? (
            <Button
              size="lg"
              data-testid="lobby-start"
              disabled={!canStart}
              onClick={() => void call(emitAck('game:start', {}))}
            >
              {t('lobby.start')}
            </Button>
          ) : (
            <p className="text-sm text-muted">{t('lobby.waitHost')}</p>
          )}
          {isHost && !canStart && <p className="text-xs text-muted">{t('lobby.needReady')}</p>}
          <Button variant="ghost" className="ml-auto" data-testid="lobby-leave" onClick={leave}>
            <LogOut className="h-4 w-4" aria-hidden />
            {t('common.leave')}
          </Button>
        </div>
      </div>

      {isDesktop ? (
        <aside aria-label={t('chat.title')}>{chatPanel}</aside>
      ) : (
        <>
          <button
            type="button"
            data-testid="chat-open"
            onClick={() => {
              setChatOpen(true);
              setSeenChat(unread);
            }}
            className="on-accent fixed bottom-4 right-4 z-30 inline-flex h-14 w-14 items-center justify-center rounded-full border-2 border-text bg-accent shadow-press-sm"
            aria-label={t('chat.open')}
          >
            <MessageCircle className="h-6 w-6" aria-hidden />
            {unread > seenChat && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white">
                {unread - seenChat}
              </span>
            )}
          </button>
          <Modal
            open={chatOpen}
            onClose={() => setChatOpen(false)}
            title={t('chat.title')}
            side="bottom"
            testId="chat-drawer"
          >
            <div className="h-full">
              <Chat />
            </div>
          </Modal>
        </>
      )}

      <Modal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        title={t('lobby.configure')}
        wide
        testId="settings-modal"
      >
        {draft && (
          <div className="space-y-4">
            <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-border" />}>
              <SettingsForm value={draft} onChange={setDraft} existingPassword={s.hasPassword} />
            </Suspense>
            <div className="flex justify-end">
              <Button
                data-testid="settings-save"
                loading={saving}
                disabled={!validateDraft(draft).ok}
                onClick={() => void saveSettings()}
              >
                {t('common.save')}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </main>
  );
}
