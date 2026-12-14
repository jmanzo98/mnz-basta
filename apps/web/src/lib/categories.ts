import { getPredefinedCategory, PREDEFINED_CATEGORIES, type Category } from '@basta/shared';
import type { Lang } from '../store/ui';

/** Etiqueta localizada: las predefinidas se traducen; las personalizadas se muestran tal cual. */
export function categoryLabel(cat: Pick<Category, 'id' | 'label' | 'custom'>, lang: Lang): string {
  if (cat.custom) return cat.label;
  return getPredefinedCategory(cat.id)?.[lang] ?? cat.label;
}

export function toCategory(id: string): Category {
  const p = getPredefinedCategory(id);
  return { id, label: p?.es ?? id, custom: false };
}

export function randomCategories(count: number, rng: () => number = Math.random): Category[] {
  const pool = [...PREDEFINED_CATEGORIES];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const a = pool[i];
    const b = pool[j];
    if (a && b) {
      pool[i] = b;
      pool[j] = a;
    }
  }
  return pool.slice(0, count).map((p) => ({ id: p.id, label: p.es, custom: false }));
}

export function newCustomId(): string {
  return `custom-${Math.random().toString(36).slice(2, 8)}`;
}
