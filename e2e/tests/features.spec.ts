import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
import { PlayerPage } from '../pages/player';

test.describe('temas y guía de juego', () => {
  test('la guía se abre desde el inicio y un tema arma la hoja de categorías', async ({
    browser,
  }) => {
    const a = await PlayerPage.open(browser, 'Ana');

    await a.tid('howto-open').click();
    await expect(a.tid('howto-modal')).toBeVisible();
    await expect(a.tid('howto-steps').locator('li')).toHaveCount(5);
    await expect(a.tid('howto-steps')).toContainText(/BASTA|STOP/);
    const modalScan = await new AxeBuilder({ page: a.page })
      .withTags(['wcag2a', 'wcag2aa'])
      .analyze();
    expect(
      modalScan.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
    ).toEqual([]);
    await a.page.keyboard.press('Escape');
    await expect(a.tid('howto-modal')).toBeHidden();

    await a.tid('create-room').click();
    await a.page.waitForURL('**/create');
    // Los campos numéricos respetan su tope: 15 jugadores se convierte en 12 (el máximo).
    await a.tid('settings-max-players').fill('15');
    await expect(a.tid('settings-max-players')).toHaveValue('12');
    await a.tid('settings-max-players').fill('');
    await a.tid('settings-max-players').blur();
    await expect(a.tid('settings-max-players')).toHaveValue('2'); // vacío vuelve al mínimo
    await a.tid('section-categories-toggle').click();
    await a.tid('pack-party').click();
    await expect(a.tid('pack-party')).toHaveAttribute('aria-pressed', 'true');
    await expect(a.tid('cat-count')).toContainText('7');
    await expect(a.tid('cat-selected-elegant-insult')).toBeVisible();
    await expect(a.tid('cat-selected-animal')).toHaveCount(0); // el tema reemplaza la selección

    await a.tid('pack-nature').click();
    await expect(a.tid('cat-selected-bird')).toBeVisible();
    await expect(a.tid('cat-selected-elegant-insult')).toHaveCount(0);
    await a.close();
  });
});
