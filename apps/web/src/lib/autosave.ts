import { useCallback, useEffect, useRef } from 'react';
import { TIMING } from '@basta/shared';
import { emitAck } from './socket';

/**
 * Autoguardado de respuestas: debounce de 2 s hacia el servidor + `flush` inmediato
 * (blur, BASTA, cambio de fase/desmontaje). Evita reenviar si nada cambió.
 */
export function useAutosave(round: number, answers: Record<string, string>, active: boolean) {
  const latest = useRef({ round, answers, active });
  const lastSent = useRef<string>('');
  latest.current = { round, answers, active };

  const flush = useCallback(async () => {
    const { round: r, answers: a, active: on } = latest.current;
    if (!on) return;
    const key = JSON.stringify([r, a]);
    if (key === lastSent.current) return;
    lastSent.current = key;
    const res = await emitAck('round:updateAnswers', { round: r, answers: a });
    if (!res.ok) lastSent.current = ''; // reintentar en el próximo ciclo
  }, []);

  useEffect(() => {
    if (!active) return;
    const id = setTimeout(() => void flush(), TIMING.autosaveMs);
    return () => clearTimeout(id);
  }, [answers, active, flush]);

  // Al salir de la pantalla (fin de ronda) enviamos lo último.
  useEffect(() => () => void flush(), [flush]);

  // Al cambiar de ronda se reinicia el control de "ya enviado".
  useEffect(() => {
    lastSent.current = '';
  }, [round]);

  return flush;
}
