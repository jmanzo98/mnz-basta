import { useEffect, useState } from 'react';
import { SERVER_URL } from '../lib/config';
import { useT } from '../lib/i18n';

/** Segundos esperados hasta que un servidor gratuito dormido responde. */
const EXPECTED_S = 60;

/**
 * Los hosts gratuitos duermen el servidor tras un rato sin tráfico. Si /health tarda
 * más de 1,5 s, mostramos una pantalla amable con progreso en lugar de un inicio roto.
 */
export function ServerWake() {
  const t = useT();
  const [waking, setWaking] = useState(false);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    let cancelled = false;
    let slowTimer: ReturnType<typeof setTimeout> | undefined;
    const started = Date.now();

    async function check() {
      slowTimer = setTimeout(() => !cancelled && setWaking(true), 1500);
      for (;;) {
        try {
          const res = await fetch(`${SERVER_URL}/health`, { cache: 'no-store' });
          if (res.ok) break;
        } catch {
          /* aún dormido o sin red: se reintenta */
        }
        if (cancelled) return;
        await new Promise((r) => setTimeout(r, 2500));
        if (cancelled) return;
      }
      clearTimeout(slowTimer);
      if (!cancelled) setWaking(false);
    }
    void check();
    const tick = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 500);
    return () => {
      cancelled = true;
      clearTimeout(slowTimer);
      clearInterval(tick);
    };
  }, []);

  if (!waking) return null;
  // Progreso asintótico: avanza rápido al principio y nunca llega a 100 % hasta que responde.
  const pct = Math.min(95, Math.round(95 * (1 - Math.exp(-elapsed / (EXPECTED_S / 2.2)))));

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="server-wake"
      className="fixed inset-0 z-[65] flex items-center justify-center bg-bg px-6"
    >
      <div className="w-full max-w-sm rounded-sheet border-2 border-text/80 bg-surface p-6 text-center shadow-sheet">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-[10px] border-[3px] border-text font-display text-2xl font-extrabold text-brand">
          B!
        </div>
        <h2 className="text-2xl font-extrabold">{t('wake.title')}</h2>
        <p className="mt-1 text-sm text-muted">{t('wake.hint')}</p>
        <div className="mt-5 h-3 overflow-hidden rounded-full border-2 border-text bg-surface">
          <div
            className="h-full bg-pencil transition-[width] duration-500 ease-ink"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="mt-2 text-xs text-muted">{t('wake.elapsed', { s: elapsed })}</p>
      </div>
    </div>
  );
}
