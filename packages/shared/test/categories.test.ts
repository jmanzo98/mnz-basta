import { describe, expect, it } from 'vitest';
import { CATEGORY_PACKS, LIMITS, getPredefinedCategory } from '../src';

describe('paquetes de categorías', () => {
  it('ids únicos y nombres en ambos idiomas', () => {
    expect(new Set(CATEGORY_PACKS.map((p) => p.id)).size).toBe(CATEGORY_PACKS.length);
    for (const p of CATEGORY_PACKS) {
      expect(p.es.length, p.id).toBeGreaterThan(0);
      expect(p.en.length, p.id).toBeGreaterThan(0);
    }
  });

  it.each(CATEGORY_PACKS.map((p) => [p.id, p] as const))(
    '%s: categorías existentes, sin repetir y dentro de los límites',
    (_id, pack) => {
      expect(pack.categories.length).toBeGreaterThanOrEqual(LIMITS.categories.min);
      expect(pack.categories.length).toBeLessThanOrEqual(LIMITS.categories.max);
      expect(new Set(pack.categories).size).toBe(pack.categories.length);
      for (const id of pack.categories) expect(getPredefinedCategory(id), id).toBeDefined();
    },
  );
});
