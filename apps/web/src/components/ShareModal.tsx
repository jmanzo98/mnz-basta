import { Check, Copy, Share2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useT } from '../lib/i18n';
import { toast } from '../store/toasts';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';

interface Props {
  open: boolean;
  onClose: () => void;
  link: string;
  code: string;
  roomName: string;
}

export function ShareModal({ open, onClose, link, code, roomName }: Props) {
  const t = useT();
  const [qr, setQr] = useState<string>();
  const [copied, setCopied] = useState(false);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  useEffect(() => {
    if (!open || qr) return;
    let alive = true;
    // Import dinámico: la librería de QR solo se descarga cuando se abre este diálogo.
    void import('qrcode').then(({ default: QR }) =>
      QR.toDataURL(link, {
        margin: 1,
        width: 360,
        color: { dark: '#111118', light: '#ffffff' },
      }).then((url) => alive && setQr(url)),
    );
    return () => {
      alive = false;
    };
  }, [open, link, qr]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.success(t('lobby.copied'));
    } catch {
      toast.info(link);
    }
  }

  async function share() {
    try {
      await navigator.share({
        title: 'MNZ Basta',
        text: t('share.text', { name: roomName }),
        url: link,
      });
    } catch {
      /* el usuario canceló */
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={t('share.title')} testId="share-modal">
      <div className="space-y-4 text-center">
        <div className="mx-auto w-56 rounded-[10px] bg-white p-3 shadow-inner">
          {qr ? (
            <img src={qr} alt={t('share.qrAlt', { code })} className="h-full w-full" />
          ) : (
            <div className="aspect-square animate-pulse rounded-lg bg-border" />
          )}
        </div>
        <p className="text-sm text-muted">{t('share.scan')}</p>
        <p className="font-display text-4xl font-extrabold tracking-[0.25em] text-brand">{code}</p>
        <div className="flex flex-col gap-2">
          {canShare && (
            <Button size="lg" data-testid="share-native" onClick={() => void share()}>
              <Share2 className="h-5 w-5" aria-hidden />
              {t('share.native')}
            </Button>
          )}
          <Button
            size="lg"
            variant={canShare ? 'secondary' : 'primary'}
            data-testid="share-copy"
            onClick={() => void copy()}
          >
            {copied ? (
              <Check className="h-5 w-5" aria-hidden />
            ) : (
              <Copy className="h-5 w-5" aria-hidden />
            )}
            {t('lobby.copyLink')}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
