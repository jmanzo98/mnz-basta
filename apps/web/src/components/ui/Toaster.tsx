import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useT } from '../../lib/i18n';
import { cn } from '../../lib/cn';
import { useToasts } from '../../store/toasts';

const icons = { info: Info, success: CheckCircle2, error: AlertCircle } as const;
const tone = { info: 'text-accent', success: 'text-success', error: 'text-danger' } as const;

export function Toaster() {
  const t = useT();
  const items = useToasts((s) => s.items);
  const dismiss = useToasts((s) => s.dismiss);
  return (
    <div
      aria-live="polite"
      role="status"
      className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex flex-col items-center gap-2 px-3"
    >
      {items.map((it) => {
        const Icon = icons[it.kind];
        return (
          <div
            key={it.id}
            data-testid={`toast-${it.kind}`}
            className="card pointer-events-auto flex w-full max-w-sm items-start gap-3 p-3 text-sm font-semibold shadow-sheet"
          >
            <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', tone[it.kind])} aria-hidden />
            <p className="flex-1">{it.text}</p>
            <button
              type="button"
              onClick={() => dismiss(it.id)}
              aria-label={t('common.close')}
              className="text-muted"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          </div>
        );
      })}
    </div>
  );
}
