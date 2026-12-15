import { cn } from '../../lib/cn';

/**
 * Subrayado irregular a mano que se dibuja de izquierda a derecha.
 * Animación en CSS puro (`.scribble-draw` en index.css) para no arrastrar
 * framer-motion al chunk principal: el logo vive en el header.
 */
export function Scribble({
  className,
  delay = 0,
  duration = 0.6,
}: {
  className?: string;
  delay?: number;
  duration?: number;
}) {
  return (
    <svg
      viewBox="0 0 300 18"
      preserveAspectRatio="none"
      aria-hidden
      className={cn('pointer-events-none block h-[0.28em] w-full overflow-visible', className)}
    >
      <path
        className="scribble-draw"
        style={{ animationDelay: `${delay}s`, animationDuration: `${duration}s` }}
        d="M3 11 C 48 5, 92 14, 140 8 S 232 4, 297 9"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        pathLength={1}
      />
    </svg>
  );
}
