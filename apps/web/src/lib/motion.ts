import type { Transition } from 'framer-motion';

/**
 * Tokens de movimiento del sistema "Papel y lápiz".
 * Micro 120–180 ms · transiciones 220–320 ms · momentos especiales ≤ 800 ms.
 * Mismos valores que las variables CSS --ease-ink / --dur-* de index.css.
 */
export const ease = [0.2, 0.8, 0.2, 1] as const;

export const dur = { micro: 0.15, move: 0.26, moment: 0.7 } as const;

/** Muelle suave, sin rebote exagerado. */
export const spring: Transition = { type: 'spring', stiffness: 520, damping: 40, mass: 0.9 };

/** Caída de sello: entra grande y rotado, golpea y se asienta. */
export const stampIn = {
  initial: { scale: 1.9, opacity: 0, rotate: -14 },
  animate: { scale: 1, opacity: 1, rotate: -6 },
  transition: { type: 'spring', stiffness: 700, damping: 30, mass: 0.7 } as Transition,
};

/** Versión para prefers-reduced-motion: solo opacidad. */
export const fadeOnly = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  transition: { duration: dur.micro } as Transition,
};
