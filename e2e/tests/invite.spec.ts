import { expect, test } from '@playwright/test';
import { PlayerPage } from '../pages/player';

test.describe('enlace de invitación', () => {
  test('un visitante nuevo ve "Unirme a la sala" (no "Crear sala"), entra y el anfitrión lo ve', async ({
    browser,
  }) => {
    const host = await PlayerPage.open(browser, 'Anfitriona');
    const code = await host.createRoom({ rounds: 1 });

    // QR + compartir desde el lobby
    await host.tid('lobby-invite').click();
    await expect(host.tid('share-modal')).toBeVisible();
    await expect(host.page.getByRole('img', { name: new RegExp(code) })).toBeVisible();
    await host.page.keyboard.press('Escape');

    // Invitado sin perfil previo abre el enlace directo
    const ctx = await browser.newContext();
    const guest = await ctx.newPage();
    await guest.goto(`/room/${code}`);
    await expect(guest.getByTestId('invite-screen')).toBeVisible();
    await expect(guest.getByTestId('create-room')).toHaveCount(0);

    await guest.getByTestId('invite-join').click(); // sin apodo → error de validación
    await expect(guest.getByTestId('invite-screen')).toBeVisible();

    await guest.getByTestId('invite-nickname').fill('Invitado');
    await guest.getByTestId('avatar-option-pulpo').click();
    await guest.getByTestId('invite-join').click();
    await expect(guest.getByTestId('phase-LOBBY')).toBeVisible();
    await expect(host.tid('player-list')).toContainText('Invitado');

    // Con perfil ya guardado, un segundo enlace entra directo
    await ctx.close();
  });
});
