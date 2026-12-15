import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

export type Phase =
  | 'LOBBY'
  | 'COUNTDOWN'
  | 'LETTER_DRAW'
  | 'PLAYING'
  | 'STOP_GRACE'
  | 'VALIDATING'
  | 'ROUND_RESULTS'
  | 'GAME_OVER';

/** Page Object de un jugador (un navegador/contexto). */
export class PlayerPage {
  private constructor(
    readonly name: string,
    readonly context: BrowserContext,
    readonly page: Page,
  ) {}

  static async open(
    browser: Browser,
    name: string,
    options: Parameters<Browser['newContext']>[0] = {},
  ): Promise<PlayerPage> {
    const context = await browser.newContext(options);
    const page = await context.newPage();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    (page as Page & { __errors?: string[] }).__errors = errors;
    await page.goto('/');
    const p = new PlayerPage(name, context, page);
    await p.setNickname(name);
    return p;
  }

  /** Errores de consola/página acumulados (para exigir "sin errores en consola"). */
  get consoleErrors(): string[] {
    return (this.page as Page & { __errors?: string[] }).__errors ?? [];
  }

  tid(id: string) {
    return this.page.getByTestId(id);
  }

  async setNickname(name: string) {
    await this.tid('home-nickname').fill(name);
  }

  // ── Sala ──

  async createRoom(
    opts: { rounds?: number; unlimited?: boolean; anonymous?: boolean } = {},
  ): Promise<string> {
    await this.tid('create-room').click();
    await this.page.waitForURL('**/create');
    if (opts.unlimited ?? true) {
      await this.tid('section-time-toggle').click();
      await this.tid('settings-unlimited').check({ force: true });
    } else {
      await this.tid('section-time-toggle').click();
    }
    if (opts.anonymous) await this.tid('settings-vote-anonymous').click();
    if (opts.rounds !== undefined) {
      await this.tid('settings-rounds').fill(String(opts.rounds));
    }
    await this.tid('create-submit').click();
    await this.page.waitForURL('**/room/*');
    await expect(this.tid('phase-LOBBY')).toBeVisible();
    return (await this.tid('room-code').innerText()).trim();
  }

  async joinWithCode(code: string) {
    await this.tid('join-code').fill(code);
    await this.tid('join-submit').click();
    await this.page.waitForURL(`**/room/${code}`);
    await expect(this.tid('phase-LOBBY')).toBeVisible();
  }

  async ready() {
    const btn = this.tid('lobby-ready');
    if ((await btn.getAttribute('aria-pressed')) !== 'true') await btn.click();
    await expect(btn).toHaveAttribute('aria-pressed', 'true');
  }

  async start() {
    const btn = this.tid('lobby-start');
    await expect(btn).toBeEnabled();
    await btn.click();
  }

  async waitPhase(phase: Phase, timeout = 30_000) {
    await expect(this.tid(`phase-${phase}`)).toBeVisible({ timeout });
  }

  // ── Ronda ──

  async letter(): Promise<string> {
    await expect(this.tid('game-letter')).toBeVisible();
    return (await this.tid('game-letter').innerText()).trim();
  }

  private answerInputs() {
    return this.page.locator('input[data-testid^="game-answer-"]');
  }

  /** Llena todas las categorías con respuestas válidas y propias de este jugador. */
  async fillAnswers(tag: string, overrides: Record<number, string> = {}) {
    const letter = await this.letter();
    const inputs = this.answerInputs();
    await expect(inputs.first()).toBeVisible();
    const n = await inputs.count();
    for (let i = 0; i < n; i++) {
      await inputs.nth(i).fill(overrides[i] ?? `${letter}${tag}${i}`.replace(/\s+/g, ''));
    }
  }

  async stop() {
    const btn = this.tid('game-stop');
    await expect(btn).toBeEnabled();
    await btn.click();
  }

  // ── Validación ──

  /** Vota 👍 todas las respuestas votables (escritorio: todas visibles; móvil: carrusel). */
  async voteAllUp() {
    await expect(this.tid('phase-VALIDATING')).toBeVisible();
    const upButtons = this.page.locator(
      'button[data-testid^="vote-up-"]:not([data-testid^="vote-up-count-"])',
    );
    await expect(upButtons.first()).toBeVisible({ timeout: 15_000 });
    for (let guard = 0; guard < 40; guard++) {
      const count = await upButtons.count();
      for (let i = 0; i < count; i++) {
        const b = upButtons.nth(i);
        if ((await b.isVisible()) && (await b.getAttribute('aria-pressed')) !== 'true') {
          await b.click().catch(() => undefined);
        }
      }
      const next = this.tid('vote-next');
      // La fase puede avanzar en cualquier momento (al votar todos); en ese caso se termina.
      const canAdvance = await next.isEnabled({ timeout: 500 }).catch(() => false);
      if (!canAdvance) break;
      await next.click({ timeout: 2000 }).catch(() => undefined);
    }
  }

  async resultsRoundPoints(): Promise<number[]> {
    await this.waitPhase('ROUND_RESULTS');
    const cells = this.page.locator('[data-testid^="round-points-"] > span:first-child');
    await expect(cells.first()).toBeVisible();
    return (await cells.allTextContents()).map((t) => Number(t.replace(/[^\d-]/g, '')));
  }

  async leave() {
    await this.tid('gameover-leave').click();
  }

  async close() {
    await this.context.close();
  }
}
