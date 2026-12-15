import { cn } from '../../lib/cn';

interface Props {
  /** Segundos restantes; `null` = sin límite. */
  seconds: number | null;
  total: number | null;
  /** Ancho aproximado del lápiz en px. */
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

const text = { accent: 'text-text', warning: 'text-warning', danger: 'text-brand' } as const;

/**
 * Temporizador "lápiz que se gasta": el cuerpo amarillo se acorta con el tiempo
 * y la punta lo acompaña. ≤10 s cambia el tono del número (sin parpadeos).
 */
export function Timer({ seconds, total, size = 88, label, testId = 'timer' }: Props) {
  const tone = timerTone(seconds);
  const ratio = seconds === null || !total ? 1 : Math.max(0, Math.min(1, seconds / total));
  const width = Math.round(size * 1.7);
  // Geometría en unidades del viewBox (200 × 28): goma 0–22, cuerpo 22–172, punta 27 de largo.
  const bodyMax = 150;
  const bodyLen = Math.max(4, bodyMax * ratio);
  return (
    <div
      role="timer"
      aria-label={label}
      data-testid={testId}
      data-tone={tone}
      className="inline-flex flex-col items-end gap-1"
    >
      <span
        className={cn(
          'font-display text-4xl font-extrabold leading-none tabular-nums transition-colors duration-move',
          text[tone],
        )}
        data-testid={`${testId}-value`}
      >
        {seconds === null ? '∞' : seconds}
      </span>
      <svg viewBox="0 0 200 28" width={width} height={(width * 28) / 200} aria-hidden>
        {/* goma y casquillo */}
        <rect
          x="1"
          y="5"
          width="13"
          height="18"
          rx="4"
          className="fill-margin stroke-text"
          strokeWidth="2"
        />
        <rect
          x="13"
          y="4"
          width="10"
          height="20"
          className="fill-muted stroke-text"
          strokeWidth="2"
        />
        {/* cuerpo que se acorta */}
        <rect
          x="22"
          y="4"
          width={bodyMax}
          height="20"
          className="fill-pencil stroke-text transition-transform duration-300 ease-linear"
          strokeWidth="2"
          style={{ transform: `scaleX(${bodyLen / bodyMax})`, transformOrigin: '22px 0' }}
          vectorEffect="non-scaling-stroke"
        />
        <line
          x1="22"
          y1="14"
          x2={22 + bodyMax}
          y2="14"
          className="stroke-text/25 transition-transform duration-300 ease-linear"
          strokeWidth="1.5"
          style={{ transform: `scaleX(${bodyLen / bodyMax})`, transformOrigin: '22px 0' }}
          vectorEffect="non-scaling-stroke"
        />
        {/* punta de madera + mina */}
        <g
          className="transition-transform duration-300 ease-linear"
          style={{ transform: `translateX(${bodyLen - bodyMax}px)` }}
        >
          <path
            d="M172 4 L194 14 L172 24 Z"
            className="fill-[#E8C79A] stroke-text"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M187 10.8 L198 14 L187 17.2 Z" className="fill-text" />
        </g>
      </svg>
    </div>
  );
}
