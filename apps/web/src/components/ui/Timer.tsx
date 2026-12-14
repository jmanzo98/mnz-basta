import { cn } from '../../lib/cn';

interface Props {
  /** Segundos restantes; `null` = sin límite. */
  seconds: number | null;
  total: number | null;
  size?: number;
  label: string;
  testId?: string;
}

export function timerTone(seconds: number | null): 'accent' | 'warning' | 'danger' {
  if (seconds === null) return 'accent';
  if (seconds <= 5) return 'danger';
  if (seconds <= 10) return 'warning';
  return 'accent';
}

const stroke = {
  accent: 'stroke-accent',
  warning: 'stroke-warning',
  danger: 'stroke-danger',
} as const;
const text = { accent: 'text-text', warning: 'text-warning', danger: 'text-danger' } as const;

/** Temporizador circular: cambia a warning ≤10 s y a danger ≤5 s. */
export function Timer({ seconds, total, size = 88, label, testId = 'timer' }: Props) {
  const tone = timerTone(seconds);
  const r = 44;
  const c = 2 * Math.PI * r;
  const ratio = seconds === null || !total ? 1 : Math.max(0, Math.min(1, seconds / total));
  return (
    <div
      role="timer"
      aria-label={label}
      data-testid={testId}
      data-tone={tone}
      className="relative inline-flex items-center justify-center"
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 100 100" width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="6" className="stroke-border" />
        <circle
          cx="50"
          cy="50"
          r={r}
          fill="none"
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - ratio)}
          className={cn('transition-[stroke-dashoffset] duration-300 ease-linear', stroke[tone])}
        />
      </svg>
      <span
        className={cn('absolute font-display text-2xl font-bold tabular-nums', text[tone])}
        data-testid={`${testId}-value`}
      >
        {seconds === null ? '∞' : seconds}
      </span>
    </div>
  );
}
