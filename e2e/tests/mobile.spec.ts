import { devices, expect, test } from '@playwright/test';
import { PlayerPage } from '../pages/player';

const iphone = { ...devices['iPhone 13'] };
// `defaultBrowserType` no es una opción de contexto.
delete (iphone as { defaultBrowserType?: string }).defaultBrowserType;

test('móvil (iPhone): sin desbordes, BASTA fijo abajo y carrusel de validación', async ({
  browser,
}) => {
  const m = await PlayerPage.open(browser, 'Movil', iphone);
  const d = await PlayerPage.open(browser, 'Escritorio');
  const noHScroll = async (p: PlayerPage) =>
    expect(
      await p.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1),
    ).toBe(true);

  await noHScroll(m);
  const code = await m.createRoom({ rounds: 1 });
  await noHScroll(m);
  await d.joinWithCode(code);
  await d.ready();
  await m.start();

  await Promise.all([m, d].map((p) => p.waitPhase('PLAYING')));
  await noHScroll(m);
  // El botón BASTA queda pegado al borde inferior del viewport.
  const viewport = m.page.viewportSize();
  const box = await m.tid('game-stop').boundingBox();
  expect(box).not.toBeNull();
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeGreaterThan((viewport?.height ?? 0) - 120);
  expect(box?.width ?? 0).toBeGreaterThan(200);

  await m.fillAnswers('mov');
  await d.fillAnswers('esc');
  await m.stop();
  await Promise.all([m, d].map((p) => p.waitPhase('VALIDATING')));
  await expect(m.tid('vote-carousel-nav')).toBeVisible({ timeout: 15_000 });
  await noHScroll(m);
  await Promise.all([m, d].map((p) => p.voteAllUp()));
  await m.waitPhase('ROUND_RESULTS');
  await noHScroll(m);
  await m.close();
  await d.close();
});
