import { useId, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { useT } from '../../lib/i18n';

interface NumberFieldProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  testId: string;
  disabled?: boolean;
  onChange: (n: number) => void;
}

/**
 * Campo numérico con límites reales: un `<input type="number">` deja escribir cualquier valor
 * aunque tenga `max`, así que aquí el tope se aplica al escribir y el mínimo al salir del
 * campo (para poder borrar y reescribir sin que salte). Mientras está por debajo del mínimo
 * avisa con el rango permitido.
 */
export function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  testId,
  disabled,
  onChange,
}: NumberFieldProps) {
  const t = useT();
  const id = useId();
  const hintId = useId();
  const invalid = !Number.isFinite(value) || value < min;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <input
        id={id}
        type="number"
        inputMode="numeric"
        data-testid={testId}
        min={min}
        max={max}
        step={step}
        value={Number.isFinite(value) ? value : ''}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? hintId : undefined}
        onChange={(e) => {
          if (e.target.value === '') return onChange(NaN);
          onChange(Math.min(max, Number(e.target.value)));
        }}
        onBlur={() => {
          if (!Number.isFinite(value)) onChange(min);
          else if (value < min) onChange(min);
        }}
        className={cn(
          'h-11 w-full rounded-[10px] border-2 bg-surface px-3.5 text-base disabled:opacity-50 sm:text-sm',
          invalid ? 'border-danger' : 'border-text/40',
        )}
      />
      {invalid && (
        <p id={hintId} className="text-xs text-danger">
          {t('settings.range', { min, max })}
        </p>
      )}
    </div>
  );
}

interface SwitchProps {
  label: string;
  checked: boolean;
  testId: string;
  onChange: (v: boolean) => void;
  hint?: ReactNode;
}

export function Switch({ label, checked, testId, onChange, hint }: SwitchProps) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1.5">
      <span className="text-sm">
        {label}
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
      <input
        type="checkbox"
        role="switch"
        data-testid={testId}
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="peer sr-only"
      />
      <span
        aria-hidden
        className={cn(
          'relative h-6 w-11 shrink-0 rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-accent peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-bg',
          checked ? 'bg-accent' : 'bg-border',
        )}
      >
        <span
          className={cn(
            'absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-all',
            checked ? 'left-[22px]' : 'left-0.5',
          )}
        />
      </span>
    </label>
  );
}

interface SegmentedProps<T extends string> {
  label: string;
  value: T;
  options: { value: T; label: string; testId: string }[];
  onChange: (v: T) => void;
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: SegmentedProps<T>) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className="inline-flex rounded-[10px] border-2 border-text/40 p-1"
    >
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          data-testid={o.testId}
          onClick={() => onChange(o.value)}
          className={cn(
            'rounded-xl px-3 py-1.5 text-sm font-medium',
            value === o.value ? 'bg-accent on-accent' : 'text-muted hover:text-text',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
