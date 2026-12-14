import { describe, expect, it } from 'vitest';
import { snapshot } from '../test/fixtures';
import {
  defaultDraft,
  draftFromSnapshot,
  draftToPatch,
  maxRoundPoints,
  validateDraft,
} from './settingsDraft';
import { randomCategories, categoryLabel, toCategory } from './categories';

describe('settingsDraft', () => {
  it('el borrador por defecto es válido', () => {
    expect(validateDraft(defaultDraft()).ok).toBe(true);
  });

  it('detecta configuraciones inválidas', () => {
    const d = { ...defaultDraft(), categories: defaultDraft().categories.slice(0, 2) };
    const r = validateDraft(d);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues.some((i) => i.path === 'categories')).toBe(true);
  });

  it('password undefined significa "sin cambios" en el parche', () => {
    const d = draftFromSnapshot(snapshot().settings);
    expect('password' in draftToPatch(d)).toBe(false);
    expect(draftToPatch({ ...d, password: null }).password).toBeNull();
    expect(draftToPatch({ ...d, password: 'abcd' }).password).toBe('abcd');
  });

  it('puntaje máximo teórico usa el bonus único y el de BASTA', () => {
    const d = defaultDraft();
    expect(maxRoundPoints(d)).toBe(d.categories.length * 20 + 5);
    expect(
      maxRoundPoints({
        ...d,
        scoring: { ...d.scoring, soloBonusEnabled: false, stopBonusEnabled: false },
      }),
    ).toBe(d.categories.length * 10);
  });
});

describe('categories helpers', () => {
  it('randomCategories devuelve n únicas', () => {
    const r = randomCategories(8);
    expect(r).toHaveLength(8);
    expect(new Set(r.map((c) => c.id)).size).toBe(8);
  });
  it('categoryLabel traduce predefinidas y respeta personalizadas', () => {
    expect(categoryLabel(toCategory('animal'), 'en')).toBe('Animal');
    expect(categoryLabel(toCategory('country'), 'en')).toBe('Country');
    expect(categoryLabel({ id: 'custom-x', label: 'Mi cosa', custom: true }, 'en')).toBe('Mi cosa');
  });
});
