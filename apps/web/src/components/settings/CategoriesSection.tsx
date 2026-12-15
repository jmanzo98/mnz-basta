import {
  closestCenter,
  defaultDropAnimationSideEffects,
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
  type DropAnimation,
} from '@dnd-kit/core';
import { restrictToParentElement, restrictToVerticalAxis } from '@dnd-kit/modifiers';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  CATEGORY_GROUP_LABELS,
  CATEGORY_PACKS,
  CATEGORY_GROUPS,
  LIMITS,
  PREDEFINED_CATEGORIES,
  type Category,
  type SavedCategorySet,
} from '@basta/shared';
import { GripVertical, Plus, Save, Shuffle, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import { categoryLabel, newCustomId, randomCategories, toCategory } from '../../lib/categories';
import { cn } from '../../lib/cn';
import { getGuestId } from '../../lib/guest';
import { useLang, useT } from '../../lib/i18n';
import { toast } from '../../store/toasts';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';

interface Props {
  value: Category[];
  onChange: (next: Category[]) => void;
}

const dropAnimation: DropAnimation = {
  duration: 220,
  easing: 'cubic-bezier(0.2, 0.9, 0.3, 1.2)',
  sideEffects: defaultDropAnimationSideEffects({ styles: { active: { opacity: '0.4' } } }),
};

interface RowViewProps {
  cat: Category;
  index: number;
  lifted?: boolean;
  onRemove?: () => void;
  handleProps?: Record<string, unknown>;
}

function RowView({ cat, index, lifted, onRemove, handleProps }: RowViewProps) {
  const t = useT();
  const lang = useLang();
  const label = categoryLabel(cat, lang);
  return (
    <div
      className={cn(
        'flex items-center gap-2 rounded-[10px] border bg-surface px-2 py-1 transition-shadow',
        lifted
          ? 'scale-[1.03] cursor-grabbing border-accent shadow-[0_12px_32px_-8px_rgb(var(--accent)/0.45)]'
          : 'border-border hover:border-accent/40',
      )}
    >
      <button
        type="button"
        data-testid={`cat-drag-${cat.id}`}
        aria-label={t('cats.drag', { name: label })}
        className={cn(
          'flex h-10 w-10 shrink-0 touch-none items-center justify-center rounded-xl text-muted transition hover:bg-accent/10 hover:text-accent focus-visible:ring-2 focus-visible:ring-accent',
          lifted ? 'cursor-grabbing text-accent' : 'cursor-grab',
        )}
        {...handleProps}
      >
        <GripVertical className="h-5 w-5" aria-hidden />
      </button>
      <span
        aria-hidden
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent/10 text-xs font-semibold tabular-nums text-accent"
      >
        {index + 1}
      </span>
      <span className="flex-1 truncate text-sm font-medium">{label}</span>
      {cat.custom && <span className="chip text-muted">{t('cats.custom')}</span>}
      {onRemove && (
        <button
          type="button"
          data-testid={`cat-remove-${cat.id}`}
          aria-label={t('cats.remove', { name: label })}
          onClick={onRemove}
          className="flex h-10 w-10 items-center justify-center rounded-xl text-muted transition hover:bg-danger/10 hover:text-danger"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>
      )}
    </div>
  );
}

function SortableRow({
  cat,
  index,
  onRemove,
}: {
  cat: Category;
  index: number;
  onRemove: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: cat.id,
  });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      data-testid={`cat-selected-${cat.id}`}
      className={cn('animate-row-in', isDragging && 'relative z-10 opacity-40')}
    >
      <RowView
        cat={cat}
        index={index}
        onRemove={onRemove}
        handleProps={{ ...attributes, ...listeners }}
      />
    </li>
  );
}

export function CategoriesSection({ value, onChange }: Props) {
  const t = useT();
  const lang = useLang();
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState<string | null>(null);
  const [custom, setCustom] = useState('');
  const [setName, setSetName] = useState('');
  const [sets, setSets] = useState<SavedCategorySet[]>([]);
  const guestId = getGuestId();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  useEffect(() => {
    let alive = true;
    api
      .listSets(guestId)
      .then((s) => alive && setSets(s))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [guestId]);

  const selectedIds = new Set(value.map((c) => c.id));
  const full = value.length >= LIMITS.categories.max;

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
    navigator.vibrate?.(8);
  }

  function onDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = value.findIndex((c) => c.id === active.id);
    const to = value.findIndex((c) => c.id === over.id);
    if (from >= 0 && to >= 0) onChange(arrayMove(value, from, to));
  }

  function toggle(id: string) {
    if (selectedIds.has(id)) onChange(value.filter((c) => c.id !== id));
    else if (!full) onChange([...value, toCategory(id)]);
  }

  function addCustom() {
    const label = custom.trim().replace(/\s+/g, ' ');
    if (!label || full) return;
    if (value.some((c) => c.label.toLowerCase() === label.toLowerCase())) {
      toast.error(t('cats.duplicate'));
      return;
    }
    onChange([...value, { id: newCustomId(), label, custom: true }]);
    setCustom('');
  }

  async function saveSet() {
    const name = setName.trim();
    if (!name) return;
    if (value.length < LIMITS.categories.min) {
      toast.error(t('cats.minError', { n: LIMITS.categories.min }));
      return;
    }
    try {
      const set: SavedCategorySet = { name, categories: value };
      await api.saveSet(guestId, set);
      setSets((prev) => [...prev.filter((s) => s.name !== name), set]);
      setSetName('');
      toast.success(t('cats.setSaved'));
    } catch {
      toast.error(t('cats.setError'));
    }
  }

  async function deleteSet(name: string) {
    try {
      await api.deleteSet(guestId, name);
      setSets((prev) => prev.filter((s) => s.name !== name));
    } catch {
      toast.error(t('cats.setError'));
    }
  }

  const q = query.trim().toLowerCase();

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h4 className="text-sm font-semibold">{t('cats.packs')}</h4>
        <ul className="flex flex-wrap gap-2" data-testid="cat-packs">
          {CATEGORY_PACKS.map((p) => {
            const active =
              value.length === p.categories.length &&
              p.categories.every((id) => selectedIds.has(id));
            return (
              <li key={p.id}>
                <button
                  type="button"
                  data-testid={`pack-${p.id}`}
                  aria-pressed={active}
                  onClick={() => onChange(p.categories.map(toCategory))}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-[10px] border-2 px-3 py-1.5 text-sm font-semibold hover:bg-border/40',
                    active ? 'border-text bg-pencil text-[#2A2722]' : 'border-text/40',
                  )}
                >
                  <span aria-hidden>{p.emoji}</span>
                  {p[lang]}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="text-xs text-muted">{t('cats.packsHint')}</p>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h4 className="text-sm font-semibold" data-testid="cat-count">
            {t('cats.selected', { n: value.length, max: LIMITS.categories.max })}
          </h4>
          <Button
            size="sm"
            variant="secondary"
            data-testid="cat-random"
            onClick={() =>
              onChange(
                randomCategories(
                  Math.min(
                    LIMITS.categories.max,
                    Math.max(LIMITS.categories.min, value.length || 7),
                  ),
                ),
              )
            }
          >
            <Shuffle className="h-4 w-4" aria-hidden />
            {t('cats.random')}
          </Button>
        </div>
        {value.length < LIMITS.categories.min && (
          <p className="mb-2 text-xs text-danger" role="alert">
            {t('cats.minError', { n: LIMITS.categories.min })}
          </p>
        )}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[restrictToVerticalAxis, restrictToParentElement]}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragCancel={() => setActiveId(null)}
        >
          <SortableContext items={value.map((c) => c.id)} strategy={verticalListSortingStrategy}>
            <ul className="space-y-1.5" data-testid="cat-selected-list">
              {value.map((c, i) => (
                <SortableRow
                  key={c.id}
                  cat={c}
                  index={i}
                  onRemove={() => onChange(value.filter((x) => x.id !== c.id))}
                />
              ))}
            </ul>
          </SortableContext>
          <DragOverlay dropAnimation={dropAnimation}>
            {activeId ? (
              <RowView
                lifted
                cat={value.find((c) => c.id === activeId) as Category}
                index={value.findIndex((c) => c.id === activeId)}
              />
            ) : null}
          </DragOverlay>
        </DndContext>
        <p className="mt-2 text-xs text-muted">{t('cats.dragHint')}</p>
      </div>

      <div className="space-y-2">
        <h4 className="text-sm font-semibold">{t('cats.customTitle')}</h4>
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            addCustom();
          }}
        >
          <Input
            label={t('cats.customLabel')}
            hideLabel
            placeholder={t('cats.customLabel')}
            data-testid="cat-custom-input"
            maxLength={LIMITS.customCategoryMax}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            className="flex-1"
          />
          <Button
            type="submit"
            variant="secondary"
            data-testid="cat-custom-add"
            disabled={!custom.trim() || full}
          >
            <Plus className="h-4 w-4" aria-hidden />
            {t('cats.add')}
          </Button>
        </form>
      </div>

      <div className="space-y-2">
        <h4 className="text-sm font-semibold">{t('cats.sets')}</h4>
        {sets.length > 0 && (
          <ul className="flex flex-wrap gap-2" data-testid="cat-sets">
            {sets.map((s) => (
              <li key={s.name} className="flex items-center rounded-[10px] border-2 border-text/40">
                <button
                  type="button"
                  data-testid={`set-load-${s.name}`}
                  onClick={() => onChange(s.categories)}
                  className="rounded-l-2xl px-3 py-1.5 text-sm hover:bg-border/40"
                >
                  {s.name} <span className="text-muted">({s.categories.length})</span>
                </button>
                <button
                  type="button"
                  data-testid={`set-delete-${s.name}`}
                  aria-label={t('cats.setDelete', { name: s.name })}
                  onClick={() => void deleteSet(s.name)}
                  className="rounded-r-2xl p-2 text-muted hover:bg-border/40"
                >
                  <Trash2 className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        )}
        <form
          className="flex items-end gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void saveSet();
          }}
        >
          <Input
            label={t('cats.setName')}
            hideLabel
            placeholder={t('cats.setName')}
            data-testid="set-name"
            maxLength={40}
            value={setName}
            onChange={(e) => setSetName(e.target.value)}
            className="flex-1"
          />
          <Button
            type="submit"
            variant="secondary"
            data-testid="set-save"
            disabled={!setName.trim()}
          >
            <Save className="h-4 w-4" aria-hidden />
            {t('cats.save')}
          </Button>
        </form>
      </div>

      <div className="space-y-3">
        <Input
          label={t('cats.search')}
          hideLabel
          placeholder={t('cats.search')}
          data-testid="cat-search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {CATEGORY_GROUPS.map((g) => {
          const items = PREDEFINED_CATEGORIES.filter(
            (c) => c.group === g && (!q || c[lang].toLowerCase().includes(q)),
          );
          if (items.length === 0) return null;
          return (
            <fieldset key={g}>
              <legend className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted">
                {CATEGORY_GROUP_LABELS[g][lang]}
              </legend>
              <div className="flex flex-wrap gap-1.5">
                {items.map((c) => {
                  const on = selectedIds.has(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      aria-pressed={on}
                      disabled={!on && full}
                      data-testid={`cat-toggle-${c.id}`}
                      onClick={() => toggle(c.id)}
                      className={cn(
                        'rounded-full border px-3 py-1 text-sm transition disabled:opacity-40',
                        on
                          ? 'border-accent bg-accent/10 font-medium text-accent'
                          : 'border-border hover:bg-border/40',
                      )}
                    >
                      {c[lang]}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          );
        })}
      </div>
    </div>
  );
}
