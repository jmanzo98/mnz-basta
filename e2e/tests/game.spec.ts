import { expect, test } from '@playwright/test';
import { PlayerPage } from '../pages/player';

test.describe('partida multijugador', () => {
  test('3 jugadores juegan 2 rondas completas (BASTA, votación, resultados, podio, revancha)', async ({
    browser,
  }) => {
    const a = await PlayerPage.open(browser, 'Ana');
    const b = await PlayerPage.open(browser, 'Beto');
    const c = await PlayerPage.open(browser, 'Carla');
    const all = [a, b, c];

    const code = await a.createRoom({ rounds: 2 });
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
    await b.joinWithCode(code);
    await c.joinWithCode(code);
    await expect(a.tid('player-list')).toContainText('Beto');
    await expect(a.tid('player-list')).toContainText('Carla');
    await b.ready();
    await c.ready();

    await a.start();

    // ── Ronda 1 ──
    await Promise.all(all.map((p) => p.waitPhase('PLAYING')));
    const letters = await Promise.all(all.map((p) => p.letter()));
    expect(new Set(letters).size).toBe(1);
    const firstLetter = letters[0];

    await expect(a.tid('game-stop')).toBeDisabled(); // BASTA exige todo lleno
    await Promise.all(all.map((p, i) => p.fillAnswers(['uno', 'dos', 'tres'][i] as string)));
    await a.stop();

    await Promise.all(all.map((p) => p.waitPhase('VALIDATING')));
    await Promise.all(all.map((p) => p.voteAllUp()));

    const points = await Promise.all(all.map((p) => p.resultsRoundPoints()));
    // Todas las respuestas válidas y únicas: 7 × 10 = 70; quien dijo BASTA suma +5.
    expect([...(points[0] as number[])].sort((x, y) => x - y)).toEqual([70, 70, 75]);

    // ── Ronda 2 (avanza sola tras los resultados o con el botón del anfitrión) ──
    // El anfitrión pausa: pasa más que la cuenta atrás (6 s) y la tabla sigue ahí para todos.
    await a.tid('results-pause').click();
    await expect(b.tid('results-paused')).toBeVisible();
    await b.page.waitForTimeout(7000);
    await b.waitPhase('ROUND_RESULTS');
    await expect(b.tid('results-pause')).toHaveCount(0); // solo el anfitrión controla
    await a.tid('results-pause').click(); // reanudar: vuelve la cuenta atrás
    await expect(b.tid('results-countdown')).toBeVisible();
    await a.tid('results-next').click();
    await Promise.all(all.map((p) => p.waitPhase('PLAYING')));
    const secondLetter = await a.letter();
    expect(secondLetter).not.toBe(firstLetter); // la letra no se repite en la partida
    await Promise.all(all.map((p, i) => p.fillAnswers(['uno', 'dos', 'tres'][i] as string)));
    await b.stop();
    await Promise.all(all.map((p) => p.waitPhase('VALIDATING')));
    await Promise.all(all.map((p) => p.voteAllUp()));

    // ── Fin de partida ──
    await Promise.all(all.map((p) => p.waitPhase('GAME_OVER', 45_000)));
    await expect(a.tid('podium')).toBeVisible();
    await expect(a.tid('game-stats')).toBeVisible();
    // Revancha: Beto la pide y Ana (anfitrión) arranca otra partida al instante, sin pasar por la sala.
    await b.tid('gameover-rematch').click();
    await expect(a.tid('gameover-rematch-count')).toContainText('1');
    await a.tid('gameover-rematch').click();
    await Promise.all(all.map((p) => p.waitPhase('PLAYING', 30_000)));
    expect(await a.letter()).toMatch(/^[A-Z]$/); // otra partida: vuelve a sortearse letra

    for (const p of all) expect(p.consoleErrors, `${p.name}: errores de consola`).toEqual([]);
    await Promise.all(all.map((p) => p.close()));
  });

  test('puntaje de repetidas: misma palabra con distinta tilde/mayúscula vale 5', async ({
    browser,
  }) => {
    const a = await PlayerPage.open(browser, 'Ana');
    const b = await PlayerPage.open(browser, 'Beto');
    const code = await a.createRoom({ rounds: 1 });
    await b.joinWithCode(code);
    await b.ready();
    await a.start();
    await Promise.all([a, b].map((p) => p.waitPhase('PLAYING')));
    const letter = await a.letter();
    // Primera categoría: la misma palabra con distinta capitalización.
    await a.fillAnswers('x', { 0: `${letter}ápido` });
    await b.fillAnswers('y', { 0: `${letter.toLowerCase()}APIDO` });
    await a.stop();
    await Promise.all([a, b].map((p) => p.waitPhase('VALIDATING')));
    await Promise.all([a, b].map((p) => p.voteAllUp()));
    const pts = await a.resultsRoundPoints();
    // 6 únicas (60) + 1 repetida (5) = 65; Ana +5 por BASTA → 70.
    expect([...pts].sort((x, y) => x - y)).toEqual([65, 70]);
    await a.close();
    await b.close();
  });
});

test.describe('reconexión', () => {
  test('recargar durante la ronda conserva lugar y respuestas', async ({ browser }) => {
    const a = await PlayerPage.open(browser, 'Ana');
    const b = await PlayerPage.open(browser, 'Beto');
    const code = await a.createRoom({ rounds: 2 });
    await b.joinWithCode(code);
    await b.ready();
    await a.start();
    await Promise.all([a, b].map((p) => p.waitPhase('PLAYING')));

    const letter = await b.letter();
    const first = b.page.locator('input[data-testid^="game-answer-"]').first();
    await first.fill(`${letter}ecarga`);
    await b.page.locator('input[data-testid^="game-answer-"]').nth(1).fill(`${letter}uardado`);
    await b.page.waitForTimeout(2600); // autoguardado (debounce de 2 s)

    await b.page.reload();
    await b.waitPhase('PLAYING');
    await expect(b.page.locator('input[data-testid^="game-answer-"]').first()).toHaveValue(
      `${letter}ecarga`,
    );
    await expect(b.page.locator('input[data-testid^="game-answer-"]').nth(1)).toHaveValue(
      `${letter}uardado`,
    );
    // Sigue en la lista de jugadores de Ana, conectado.
    await expect(a.tid('rival-list')).toContainText('Beto');
    await a.close();
    await b.close();
  });
});
