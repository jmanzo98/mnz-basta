import { WifiOff } from 'lucide-react';
import { useT } from '../lib/i18n';
import { useGame } from '../store/game';

export function ConnectionBanner() {
  const t = useT();
  const status = useGame((s) => s.connection);
  if (status === 'online') return null;
  return (
    <div
      role="status"
      data-testid="connection-banner"
      className="flex items-center justify-center gap-2 bg-warning/15 px-3 py-1.5 text-xs font-medium text-warning"
    >
      <WifiOff className="h-3.5 w-3.5" aria-hidden />
      {status === 'connecting' ? t('conn.connecting') : t('conn.offline')}
    </div>
  );
}
