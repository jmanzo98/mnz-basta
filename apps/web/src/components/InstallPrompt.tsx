import { Download, Share, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useT } from '../lib/i18n';
import { Button } from './ui/Button';

interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const KEY = 'basta.install.dismissed';

function isStandalone(): boolean {
  return (
    window.matchMedia?.('(display-mode: standalone)').matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function isIos(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

/** Invita a instalar la app: botón nativo en Chrome/Android; instrucciones en iOS Safari. */
export function InstallPrompt() {
  const t = useT();
  const [event, setEvent] = useState<InstallEvent | null>(null);
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(KEY) === '1';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setEvent(e as InstallEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (dismissed || isStandalone()) return null;
  const ios = isIos();
  if (!event && !ios) return null;

  function close() {
    setDismissed(true);
    try {
      localStorage.setItem(KEY, '1');
    } catch {
      /* sin almacenamiento */
    }
  }

  async function install() {
    if (!event) return;
    await event.prompt();
    await event.userChoice.catch(() => undefined);
    setEvent(null);
  }

  return (
    <div
      data-testid="install-prompt"
      className="mx-auto mb-6 flex max-w-md items-center gap-3 rounded-[10px] border-2 border-text/40 bg-surface px-4 py-3 text-left shadow-sm"
    >
      <img src="/icon-192.png" alt="" className="h-10 w-10 rounded-xl" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-extrabold">{t('install.title')}</p>
        <p className="text-xs text-muted">
          {event ? (
            t('install.hint')
          ) : (
            <>
              {t('install.ios1')} <Share className="inline h-3.5 w-3.5" aria-hidden />{' '}
              {t('install.ios2')}
            </>
          )}
        </p>
      </div>
      {event && (
        <Button size="sm" data-testid="install-button" onClick={() => void install()}>
          <Download className="h-4 w-4" aria-hidden />
          {t('install.button')}
        </Button>
      )}
      <button
        type="button"
        onClick={close}
        aria-label={t('common.close')}
        className="rounded-lg p-1.5 text-muted hover:bg-border/50 hover:text-text"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
    </div>
  );
}
