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

test.describe('votación anónima', () => {
  test('cada palabra sale una vez y sin nombre; los autores se ven en los resultados', async ({
    browser,
  }) => {
    const a = await PlayerPage.open(browser, 'Ana');
    const b = await PlayerPage.open(browser, 'Beto');
    const c = await PlayerPage.open(browser, 'Carla');
    const all = [a, b, c];
    const code = await a.createRoom({ rounds: 1, anonymous: true });
    await b.joinWithCode(code);
    await c.joinWithCode(code);
    await b.ready();
    await c.ready();
    await a.start();
    await Promise.all(all.map((p) => p.waitPhase('PLAYING')));
    const letter = await a.letter();

    // Ana y Beto escriben lo mismo en la 1.ª categoría; Carla, otra palabra.
    await a.fillAnswers('x', { 0: `${letter}igual` });
    await b.fillAnswers('y', { 0: `${letter}igual` });
    await c.fillAnswers('z', { 0: `${letter}otra` });
    await a.stop();
    await Promise.all(all.map((p) => p.waitPhase('VALIDATING')));

    await expect(c.tid('vote-anonymous-hint')).toBeVisible();
    const first = c.page.locator('[data-testid^="vote-category-"]').first();
    await expect(first.locator('[data-testid^="vote-entry-"]')).toHaveCount(2); // igual + otra
    await expect(
      first.locator('[data-testid^="vote-answer-"]', { hasText: `${letter}igual` }),
    ).toHaveCount(1);
    // Sin nombres en toda la pantalla de votación.
    await expect(c.page.locator('main').first()).not.toContainText(/Ana|Beto|Carla/);
    // Ana ve que "igual" es suya (no la vota); Carla sí puede votarla.
    await expect(a.page.locator('[data-testid^="vote-mine-"]').first()).toBeVisible();
    const scan = await new AxeBuilder({ page: c.page }).withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(
      scan.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical'),
    ).toEqual([]);

    await Promise.all(all.map((p) => p.voteAllUp()));
    await a.waitPhase('ROUND_RESULTS');
    await expect(a.tid('results-table')).toContainText('Beto'); // aquí sí se revela quién es quién
    await Promise.all(all.map((p) => p.close()));
  });
});
