import { useUi } from '../store/ui';

let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx ??= new Ctor();
  if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
  return ctx;
}

function tone(
  freq: number,
  duration: number,
  delay = 0,
  type: OscillatorType = 'sine',
  gain = 0.07,
) {
  if (!useUi.getState().sound) return;
  const c = audio();
  if (!c) return;
  const start = c.currentTime + delay;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, start);
  g.gain.exponentialRampToValueAtTime(gain, start + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  osc.connect(g).connect(c.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/** Efectos cortos y opcionales (se silencian con el botón de sonido). */
export const sfx = {
  letter: () => {
    tone(523, 0.12);
    tone(659, 0.12, 0.12);
    tone(784, 0.22, 0.24);
  },
  tick: () => tone(880, 0.06, 0, 'square', 0.04),
  stop: () => {
    tone(220, 0.25, 0, 'sawtooth', 0.08);
    tone(165, 0.35, 0.2, 'sawtooth', 0.08);
  },
  result: () => {
    tone(659, 0.12);
    tone(784, 0.12, 0.12);
    tone(988, 0.25, 0.24);
  },
  join: () => tone(740, 0.08),
  /** Fanfarria de victoria: arpegio ascendente con remate. */
  win: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.16, i * 0.12, 'triangle', 0.08));
    tone(1047, 0.5, 0.5, 'triangle', 0.08);
    tone(1319, 0.6, 0.55, 'sine', 0.05);
  },
  /** Podio: un lugar sube al cajón (3.º más grave, 2.º más agudo). */
  reveal: (place: number) => {
    const base = place >= 3 ? 392 : 494;
    tone(base, 0.12, 0, 'triangle', 0.08);
    tone(base * 1.5, 0.2, 0.1, 'triangle', 0.07);
  },
  /** Redoble corto antes de alumbrar al ganador (golpes que se aceleran). */
  drum: () => {
    for (let i = 0; i < 12; i++) tone(120 + i * 5, 0.05, i * 0.08 - i * i * 0.0022, 'square', 0.03);
  },
  /** Cuenta final: el tono sube en los últimos 3 segundos. */
  urgent: (n: number) => tone(n <= 3 ? 1175 : 988, n <= 3 ? 0.14 : 0.08, 0, 'square', 0.05),
};

export function vibrate(pattern: number | number[]): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    navigator.vibrate(pattern);
  }
}
