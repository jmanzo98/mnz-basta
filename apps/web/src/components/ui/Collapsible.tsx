import { ChevronDown } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { cn } from '../../lib/cn';

interface Props {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  testId: string;
  children: ReactNode;
}

export function Collapsible({ title, summary, defaultOpen = false, testId, children }: Props) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <section className="card overflow-hidden" data-testid={testId}>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          data-testid={`${testId}-toggle`}
          className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left"
        >
          <span className="font-display text-lg font-bold">{title}</span>
          <span className="flex items-center gap-2 text-sm text-muted">
            {summary && <span className="hidden sm:inline">{summary}</span>}
            <ChevronDown
              className={cn('h-4 w-4 transition-transform', open && 'rotate-180')}
              aria-hidden
            />
          </span>
        </button>
      </h3>
      {open && (
        <div id={id} className="border-t-2 border-dashed border-border p-5">
          {children}
        </div>
      )}
    </section>
  );
}
