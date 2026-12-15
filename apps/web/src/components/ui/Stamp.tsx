import { motion } from 'framer-motion';
import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { useMediaQuery } from '../../lib/hooks';
import { fadeOnly, stampIn } from '../../lib/motion';

export type StampTone = 'ok' | 'dup' | 'bad' | 'brand' | 'ink';

const tones: Record<StampTone, string> = {
  ok: 'border-success text-success',
  dup: 'border-warning text-warning border-dashed',
  bad: 'border-danger text-danger',
  brand: 'border-brand text-brand',
  ink: 'border-accent text-accent',
};

interface Props {
  tone: StampTone;
  children: ReactNode;
  /** Retraso en segundos (para estampar varios en cascada). */
  delay?: number;
  /** Si es false, se dibuja quieto (sin caída). */
  animate?: boolean;
  /** md: sello de respuesta · xl: sello del BASTA a pantalla completa. */
  size?: 'md' | 'xl';
  className?: string;
  'data-testid'?: string;
}

/** Sello de goma: borde de tinta, mayúsculas espaciadas, cae y se asienta ligeramente girado. */
export function Stamp({
  tone,
  children,
  delay = 0,
  animate = true,
  size = 'md',
  className,
  ...rest
}: Props) {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const base = reduced ? fadeOnly : stampIn;
  return (
    <motion.span
      {...(animate ? { initial: base.initial, animate: base.animate } : {})}
      transition={animate ? { ...base.transition, delay } : undefined}
      style={animate ? undefined : { rotate: -6 }}
      className={cn(
        'inline-flex select-none items-center gap-1 whitespace-nowrap font-extrabold uppercase leading-tight',
        size === 'xl'
          ? 'rounded-xl border-[6px] bg-bg/90 px-6 py-2 font-display text-5xl tracking-[0.06em] sm:text-6xl'
          : 'rounded-md border-[3px] bg-surface/40 px-2 py-0.5 text-[0.72rem] tracking-[0.12em]',
        tones[tone],
        className,
      )}
      {...rest}
    >
      {children}
    </motion.span>
  );
}
