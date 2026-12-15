import { Scribble } from './ui/Scribble';

/**
 * Isotipo: signo "!" cuyo punto es un botón de golpe (el botón de BASTA).
 * Hereda el color del texto; las líneas de separación usan el color de fondo.
 */
export function BangButton({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 100"
      aria-hidden
      className={className}
      fill="currentColor"
      focusable="false"
    >
      <path d="M6 4a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4l-4.6 44a4 4 0 0 1-4 3.6h-10.8a4 4 0 0 1-4-3.6z" />
      <ellipse cx="20" cy="93" rx="20" ry="6.5" />
      <rect
        x="6"
        y="79"
        width="28"
        height="12"
        rx="3.5"
        stroke="rgb(var(--bg))"
        strokeWidth="3"
        paintOrder="stroke"
      />
      <rect
        x="10"
        y="66"
        width="20"
        height="12"
        rx="4"
        stroke="rgb(var(--bg))"
        strokeWidth="3"
        paintOrder="stroke"
      />
    </svg>
  );
}

/**
 * Logotipo MNZ BASTA!: sello "MNZ" + palabra en Bricolage con subrayado de lápiz.
 * El tamaño se controla con la clase text-* (todo está en em).
 */
export function Logo({
  className = 'text-2xl',
  badge = true,
  underline = true,
}: {
  className?: string;
  badge?: boolean;
  underline?: boolean;
}) {
  return (
    <span
      role="img"
      aria-label="MNZ Basta"
      className={`inline-flex items-center gap-[0.28em] font-logo font-extrabold leading-none text-text ${className}`}
    >
      {badge && (
        <span
          aria-hidden
          className="-rotate-6 rounded-[0.16em] border-[0.08em] border-brand px-[0.2em] pb-[0.06em] pt-[0.1em] text-[0.38em] tracking-[0.08em] text-brand"
        >
          MNZ
        </span>
      )}
      <span aria-hidden className="relative inline-flex items-end tracking-[-0.03em]">
        <span>BASTA</span>
        <BangButton className="ml-[0.05em] h-[0.92em] w-[0.37em] text-brand" />
        {underline && (
          <Scribble className="absolute -bottom-[0.2em] left-0 w-[calc(100%-0.4em)] text-pencil" />
        )}
      </span>
    </span>
  );
}
