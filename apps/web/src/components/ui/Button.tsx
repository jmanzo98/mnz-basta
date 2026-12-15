import { Loader2 } from 'lucide-react';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/cn';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md' | 'lg' | 'xl';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

// Botones como objetos físicos: borde de grafito y sombra dura que se hunde al presionar.
const variants: Record<Variant, string> = {
  primary:
    'border-2 border-text bg-brand on-brand shadow-press-sm hover:-translate-y-px active:translate-y-[3px] active:shadow-none',
  secondary:
    'border-2 border-text bg-pencil text-[#2A2722] shadow-press-sm hover:-translate-y-px active:translate-y-[3px] active:shadow-none',
  ghost: 'text-text underline-offset-4 hover:bg-text/5 hover:underline',
  danger:
    'border-2 border-text bg-danger on-brand shadow-press-sm hover:-translate-y-px active:translate-y-[3px] active:shadow-none',
};

const sizes: Record<Size, string> = {
  sm: 'h-10 px-3 text-sm',
  md: 'h-11 px-4 text-sm',
  lg: 'h-14 px-6 text-base',
  // Botón de BASTA: grande, tipografía de exhibición.
  xl: 'h-16 px-6 font-display text-3xl font-extrabold tracking-wide',
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'primary',
    size = 'md',
    loading,
    disabled,
    className,
    children,
    type = 'button',
    ...rest
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={cn(
        'inline-flex select-none items-center justify-center gap-2 rounded-[10px] font-bold transition duration-micro ease-ink disabled:cursor-not-allowed disabled:translate-y-0 disabled:opacity-45 disabled:shadow-none',
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
});
