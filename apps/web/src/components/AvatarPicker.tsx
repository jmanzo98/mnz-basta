import type { AvatarId } from '@basta/shared';
import { Shuffle } from 'lucide-react';
import { useRef, type KeyboardEvent } from 'react';
import { AVATARS, randomAvatarId } from '../lib/avatars';
import { cn } from '../lib/cn';
import { useT } from '../lib/i18n';
import { Avatar } from './ui/Avatar';

interface Props {
  selectedId: string;
  onSelect: (id: AvatarId) => void;
}

const COLS = 4;

export function AvatarPicker({ selectedId, onSelect }: Props) {
  const t = useT();
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);

  function onKeyDown(e: KeyboardEvent<HTMLButtonElement>, index: number) {
    const n = AVATARS.length;
    const delta: Record<string, number> = {
      ArrowRight: 1,
      ArrowLeft: -1,
      ArrowDown: COLS,
      ArrowUp: -COLS,
    };
    const step = delta[e.key];
    if (step === undefined) return;
    e.preventDefault();
    const next = (index + step + n) % n;
    const option = AVATARS[next];
    if (option) {
      onSelect(option.id);
      buttons.current[next]?.focus();
    }
  }

  const selectedIndex = Math.max(
    0,
    AVATARS.findIndex((a) => a.id === selectedId),
  );

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-4">
        <Avatar avatarId={selectedId} size={72} label={t('avatar.preview')} />
        <button
          type="button"
          data-testid="avatar-random"
          onClick={() => onSelect(randomAvatarId())}
          className="inline-flex h-10 items-center gap-2 rounded-[10px] border-2 border-text/60 px-3 text-sm font-bold transition duration-micro hover:border-text active:translate-y-0.5"
        >
          <Shuffle className="h-4 w-4" aria-hidden />
          {t('avatar.random')}
        </button>
      </div>

      <div
        role="radiogroup"
        aria-label={t('avatar.group')}
        className="grid grid-cols-4 gap-1.5"
        data-testid="avatar-grid"
      >
        {AVATARS.map((avatar, index) => {
          const selected = index === selectedIndex && avatar.id === selectedId;
          const name = t(`avatar.name.${avatar.id}`);
          return (
            <button
              key={avatar.id}
              ref={(el) => {
                buttons.current[index] = el;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={name}
              tabIndex={index === selectedIndex ? 0 : -1}
              data-testid={`avatar-option-${avatar.id}`}
              onClick={() => onSelect(avatar.id)}
              onKeyDown={(e) => onKeyDown(e, index)}
              className={cn(
                'flex flex-col items-center gap-1 rounded-[10px] p-1.5 transition focus-visible:ring-2 focus-visible:ring-accent',
                selected
                  ? 'bg-pencil/30 ring-[3px] ring-text ring-offset-2 ring-offset-surface'
                  : 'opacity-90 hover:scale-105 hover:opacity-100',
              )}
            >
              <Avatar avatarId={avatar.id} size={52} />
              <span className="text-[11px] font-medium leading-none text-text" aria-hidden>
                {name}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
