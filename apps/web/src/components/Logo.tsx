/** Signo "!" con forma de botón de golpe (el botón de BASTA). Hereda el color del texto padre. */
export function BangButton({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 100"
      aria-hidden
      className={className}
      fill="currentColor"
      focusable="false"
    >
      {/* barra cónica */}
      <path d="M6 4a4 4 0 0 1 4-4h20a4 4 0 0 1 4 4l-4.6 44a4 4 0 0 1-4 3.6h-10.8a4 4 0 0 1-4-3.6z" />
      {/* botón de tres niveles: base, aro y tapa */}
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

/** Logo MNZ BASTA!: insignia + wordmark. El tamaño se controla con la clase text-* (em). */
export function Logo({
  className = 'text-2xl',
  badge = true,
}: {
  className?: string;
  badge?: boolean;
}) {
  return (
    <span
      role="img"
      aria-label="MNZ Basta"
      className={`inline-flex items-center gap-[0.32em] font-logo font-extrabold leading-none tracking-[-0.01em] text-text ${className}`}
    >
      {badge && (
        <span
          aria-hidden
          className="rounded-[0.3em] border-[0.11em] border-accent px-[0.22em] pb-[0.07em] pt-[0.1em] text-[0.46em] tracking-[0.02em]"
        >
          MNZ
        </span>
      )}
      <span aria-hidden className="inline-flex items-end">
        <span>B</span>
        <span className="text-accent">A</span>
        <span>STA</span>
        <BangButton className="ml-[0.04em] h-[0.9em] w-[0.36em] -translate-y-[0.02em] text-danger" />
      </span>
    </span>
  );
}
