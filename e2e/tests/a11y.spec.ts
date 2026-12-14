import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { PlayerPage } from '../pages/player';

async function scan(page: Page, label: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );
  expect(
    serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes[0]?.target.join(' ')}`),
    `${label}: violaciones de accesibilidad`,
  ).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`accesibilidad (axe) en las pantallas principales — ${scheme}`, async ({ browser }) => {
    const ctxOpts = { colorScheme: scheme } as const;
    const a = await PlayerPage.open(browser, 'Ana', ctxOpts);
    const b = await PlayerPage.open(browser, 'Beto', ctxOpts);
    await scan(a.page, 'inicio');

    await a.tid('create-room').click();
    await a.page.waitForURL('**/create');
    await a.tid('section-categories-toggle').click();
    await scan(a.page, 'configuración');
    await a.tid('section-time-toggle').click();
    await a.tid('settings-unlimited').check({ force: true });
    await a.tid('create-submit').click();
    await a.page.waitForURL('**/room/*');
    const code = (await a.tid('room-code').innerText()).trim();
    await scan(a.page, 'sala de espera');

    await b.joinWithCode(code);
    await b.ready();
    await a.start();
    await a.waitPhase('PLAYING');
    await scan(a.page, 'juego');

    await a.fillAnswers('uno');
    await b.fillAnswers('dos');
    await a.stop();
    await a.waitPhase('VALIDATING');
    await expect(a.page.locator('button[data-testid^="vote-up-"]').first()).toBeVisible({
      timeout: 15_000,
    });
    await scan(a.page, 'validación');
    await a.close();
    await b.close();
  });
}
