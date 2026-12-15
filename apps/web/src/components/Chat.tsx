import { LIMITS } from '@basta/shared';
import { Send } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { cn } from '../lib/cn';
import { errorMessage } from '../lib/connection';
import { useT } from '../lib/i18n';
import { emitAck } from '../lib/socket';
import { useGame } from '../store/game';
import { toast } from '../store/toasts';
import { Button } from './ui/Button';

type Translate = ReturnType<typeof useT>;

/** Los mensajes de sistema llegan como `@sys:{k,a}`; se traducen según el idioma activo. */
function systemText(raw: string, t: Translate): string {
  if (!raw.startsWith('@sys:')) return raw;
  try {
    const { k, a } = JSON.parse(raw.slice(5)) as { k: string; a?: string[] };
    return t(`sys.${k}` as never, { name: a?.[0] ?? '', n: a?.[0] ?? '' });
  } catch {
    return raw;
  }
}

export function Chat() {
  const t = useT();
  const chat = useGame((s) => s.chat);
  const selfId = useGame((s) => s.snapshot?.selfId);
  const muted = useGame(
    (s) => !!s.snapshot?.players.find((p) => p.id === s.snapshot?.selfId)?.muted,
  );
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: 'end' });
  }, [chat.length]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = text.trim();
    if (!value || sending) return;
    setSending(true);
    const res = await emitAck('chat:send', { text: value });
    setSending(false);
    if (res.ok) setText('');
    else toast.error(errorMessage(res));
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-1"
        role="log"
        aria-live="polite"
        aria-label={t('chat.title')}
        data-testid="chat-log"
      >
        {chat.length === 0 && <p className="text-sm text-muted">{t('chat.empty')}</p>}
        {chat.map((m) =>
          m.kind === 'system' ? (
            <p
              key={m.id}
              className="text-center text-xs italic text-muted"
              data-testid="chat-system"
            >
              {systemText(m.text, t)}
            </p>
          ) : (
            <div
              key={m.id}
              data-testid="chat-message"
              className={cn('flex flex-col', m.playerId === selfId ? 'items-end' : 'items-start')}
            >
              <span className="text-xs text-muted">{m.nickname}</span>
              <span
                className={cn(
                  'max-w-[90%] break-words rounded-[10px] px-3 py-1.5 text-sm',
                  m.playerId === selfId
                    ? 'bg-accent on-accent'
                    : 'border-2 border-border bg-surface',
                )}
              >
                {m.text}
              </span>
            </div>
          ),
        )}
        <div ref={endRef} />
      </div>
      <form onSubmit={submit} className="mt-3 flex items-end gap-2">
        <input
          data-testid="chat-input"
          aria-label={muted ? t('chat.muted') : t('chat.placeholder')}
          placeholder={muted ? t('chat.muted') : t('chat.placeholder')}
          disabled={muted}
          value={text}
          maxLength={LIMITS.chatMax}
          onChange={(e) => setText(e.target.value)}
          className="h-11 min-w-0 flex-1 rounded-[10px] border-2 border-text/40 bg-surface px-3.5 text-base sm:text-sm"
        />
        <Button
          type="submit"
          data-testid="chat-send"
          aria-label={t('chat.send')}
          disabled={muted || !text.trim()}
          className="w-11 px-0"
        >
          <Send className="h-4 w-4" aria-hidden />
        </Button>
      </form>
    </div>
  );
}
