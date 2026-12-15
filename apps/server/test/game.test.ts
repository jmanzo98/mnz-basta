import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type {
  GameOver,
  RoomSettingsPatch,
  RoomSnapshot,
  RoundResults,
  VoteState,
} from '@basta/shared';
import { answerFor, startServer, type Client, type TestServer } from './helpers';

let srv: TestServer;
beforeEach(async () => {
  srv = await startServer();
});
afterEach(async () => {
  await srv.stop();
});

const three = (cats = 3): RoomSettingsPatch => ({
  categories: [
    { id: 'name', label: 'Nombre', custom: false },
    { id: 'animal', label: 'Animal', custom: false },
    { id: 'color', label: 'Color', custom: false },
    { id: 'thing', label: 'Cosa', custom: false },
  ].slice(0, cats),
  roundSeconds: null,
  end: { mode: 'rounds', rounds: 2 },
});

async function lobby(settings = three()) {
  const host = await srv.client('Ana');
  const code = await host.create(settings);
  const b = await srv.client('Beto');
  const c = await srv.client('Carla');
  expect((await b.join(code)).ok).toBe(true);
  expect((await c.join(code)).ok).toBe(true);
  expect((await b.emit('player:ready', { ready: true })).ok).toBe(true);
  expect((await c.emit('player:ready', { ready: true })).ok).toBe(true);
  return { host, b, c, code, all: [host, b, c] };
}

async function fill(client: Client, idx: number, state: RoomSnapshot, dupFirst = false) {
  const letter = state.letter as string;
  const answers: Record<string, string> = {};
  state.settings.categories.forEach((cat, i) => {
    answers[cat.id] = dupFirst && i === 0 ? `${letter}igual` : answerFor(letter, idx, i);
  });
  return client.emit('round:updateAnswers', { round: state.round, answers });
}

async function voteAllUp(client: Client, vs: VoteState) {
  for (const e of vs.entries) {
    if (e.playerId === client.id || e.auto.status === 'invalid') continue;
    const r = await client.emit('vote:cast', {
      targetPlayerId: e.playerId,
      categoryId: e.categoryId,
      approve: true,
    });
    expect(r.ok).toBe(true);
  }
}

describe('partida completa', () => {
  it('3 jugadores, 2 rondas (BASTA + fin de tiempo), votación, resultados, podio y revancha', async () => {
    const { host, b, c, all } = await lobby();
    expect((await host.emit('game:start')).ok).toBe(true);

    // ── Ronda 1: BASTA ──
    const states = await Promise.all(all.map((x) => x.waitPhase('PLAYING', 1)));
    const letter1 = states[0]?.letter as string;
    expect(letter1).toBeTruthy();
    await Promise.all(all.map((x, i) => fill(x, i, states[i] as RoomSnapshot, i > 0)));
    expect((await host.emit('round:stop')).ok).toBe(true);
    await Promise.all(all.map((x) => x.waitFor('round:stopped')));
    await Promise.all(all.map((x) => x.waitPhase('VALIDATING', 1)));
    const vstates = await Promise.all(
      all.map((x) => x.waitFor<VoteState>('vote:state', (v) => v.round === 1)),
    );
    expect(vstates[0]?.entries).toHaveLength(9);
    // La primera categoría de B y C es repetida.
    const dup = vstates[0]?.entries.filter((e) => e.categoryId === 'name' && e.repeated);
    expect(dup?.map((e) => e.playerId).sort()).toEqual([b.id, c.id].sort());
    await Promise.all(all.map((x, i) => voteAllUp(x, vstates[i] as VoteState)));

    const r1 = await host.waitFor<RoundResults>('round:results', (r) => r.round === 1);
    const byPlayer = Object.fromEntries(r1.scores.map((s) => [s.playerId, s]));
    expect(byPlayer[host.id]?.categoryPoints).toBe(30);
    expect(byPlayer[host.id]?.stopAdjustment).toBe(5);
    expect(byPlayer[host.id]?.total).toBe(35);
    expect(byPlayer[b.id]?.total).toBe(25); // 5 (repetida) + 10 + 10
    expect(byPlayer[c.id]?.total).toBe(25);
    expect(r1.totals[host.id]).toBe(35);

    // ── Ronda 2: fin de tiempo (se avanza sola tras los resultados) ──
    const s2 = await Promise.all(all.map((x) => x.waitPhase('PLAYING', 2)));
    const letter2 = s2[0]?.letter as string;
    expect(letter2).not.toBe(letter1);
    // solo A llena; el resto queda vacío
    await fill(host, 0, s2[0] as RoomSnapshot);
    expect((await b.emit('round:stop')).ok).toBe(false); // B no llenó nada
    expect((await host.emit('round:stop')).ok).toBe(true);
    const v2 = await Promise.all(
      all.map((x) => x.waitFor<VoteState>('vote:state', (v) => v.round === 2)),
    );
    expect(v2[0]?.entries).toHaveLength(3);
    await Promise.all(all.map((x, i) => voteAllUp(x, v2[i] as VoteState)));

    const over = await host.waitFor<GameOver>('game:over');
    expect(over.ranking[0]).toMatchObject({ playerId: host.id, rank: 1 });
    expect(over.ranking).toHaveLength(3);
    expect(over.stats.mostStops).toEqual({ playerId: host.id, count: 2 });

    // Las letras no se repiten.
    const letters = host.log
      .filter((l) => l.event === 'round:letter')
      .map((l) => (l.data as { letter: string }).letter);
    expect(new Set(letters).size).toBe(letters.length);

    // ── Revancha ──
    expect((await b.emit('game:start')).ok).toBe(false); // solo el anfitrión
    expect((await host.emit('game:start')).ok).toBe(true);
    const lobbyAgain = await host.waitPhase('LOBBY');
    expect(lobbyAgain.players.every((p) => p.score === 0)).toBe(true);
  });

  it('el fin de tiempo cierra la ronda sin BASTA', async () => {
    const h = await srv.client('Hugo');
    const code = await h.create({ ...three(3), roundSeconds: 30 });
    const p = await srv.client('Paco');
    await p.join(code);
    await p.emit('player:ready', { ready: true });
    await h.emit('game:start');
    const t0 = Date.now();
    await h.waitPhase('VALIDATING', 1);
    expect(Date.now() - t0).toBeLessThan(5000);
  });

  it('no filtra respuestas ajenas antes de la validación', async () => {
    const { host, b, all } = await lobby();
    await host.emit('game:start');
    const [sa] = await Promise.all(all.map((x) => x.waitPhase('PLAYING', 1)));
    await fill(b, 1, sa as RoomSnapshot);
    await host.waitFor('room:patch', (p: { players: { id: string; filledCount: number }[] }) =>
      p.players.some((pl) => pl.id === b.id && pl.filledCount === 3),
    );
    const serialized = JSON.stringify(host.log.filter((l) => l.event !== 'chat:message'));
    expect(serialized).not.toContain('p1c0');
    expect(host.count('vote:state')).toBe(0);
    expect(host.state?.myAnswers).toEqual({});
  });

  it('BASTA exige todas las categorías llenas y las respuestas tardías se rechazan', async () => {
    const { host, all } = await lobby();
    await host.emit('game:start');
    const [sa] = await Promise.all(all.map((x) => x.waitPhase('PLAYING', 1)));
    const half = await host.emit('round:updateAnswers', {
      round: 1,
      answers: { name: `${sa?.letter}x` },
    });
    expect(half.ok).toBe(true);
    const r = await host.emit('round:stop');
    expect(r).toMatchObject({ ok: false, code: 'NOT_ALL_FILLED' });
    await fill(host, 0, sa as RoomSnapshot);
    expect((await host.emit('round:stop')).ok).toBe(true);
    await host.waitPhase('VALIDATING', 1);
    await new Promise((r2) => setTimeout(r2, 120));
    const late = await host.emit('round:updateAnswers', { round: 1, answers: { name: 'tarde' } });
    expect(late).toMatchObject({ ok: false, code: 'INVALID_PHASE' });
  });

  it('el anfitrión desempata y solo en caso de empate', async () => {
    const { host, b, c, all } = await lobby(three(3));
    await host.emit('game:start');
    const states = await Promise.all(all.map((x) => x.waitPhase('PLAYING', 1)));
    await Promise.all(all.map((x, i) => fill(x, i, states[i] as RoomSnapshot)));
    await host.emit('round:stop');
    const vs = await Promise.all(
      all.map((x) => x.waitFor<VoteState>('vote:state', (v) => v.round === 1)),
    );
    // Entrada de C: B vota 👍, A (host) vota 👎 → empate.
    const target = { targetPlayerId: c.id, categoryId: 'name' };
    expect((await host.emit('vote:hostOverride', { ...target, approve: false })).ok).toBe(true);
    expect((await b.emit('vote:hostOverride', { ...target, approve: true })).ok).toBe(false);
    await b.emit('vote:cast', { ...target, approve: true });
    await host.emit('vote:cast', { ...target, approve: false });
    // Con 1 a favor y 1 en contra, el override del host (rechazar) decide.
    for (const [x, v] of [
      [host, vs[0]],
      [b, vs[1]],
      [c, vs[2]],
    ] as const) {
      for (const e of v?.entries ?? []) {
        if (e.playerId === x.id || (e.playerId === c.id && e.categoryId === 'name')) continue;
        await x.emit('vote:cast', {
          targetPlayerId: e.playerId,
          categoryId: e.categoryId,
          approve: true,
        });
      }
    }
    const res = await host.waitFor<RoundResults>('round:results');
    const cScore = res.scores.find((s) => s.playerId === c.id);
    expect(cScore?.answers.name?.valid).toBe(false);
    expect(cScore?.answers.name?.points).toBe(0);
    // Los autores no votan su propia respuesta.
    const self = await c.emit('vote:cast', {
      targetPlayerId: c.id,
      categoryId: 'name',
      approve: true,
    });
    expect(self.ok).toBe(false);
  });
});

describe('terminar partida (anfitrión)', () => {
  it('sin rondas cerradas vuelve al lobby y el espectador entra como jugador', async () => {
    const host = await srv.client('Ana');
    const code = await host.create(three());
    const b = await srv.client('Beto');
    await b.join(code);
    await b.emit('player:ready', { ready: true });
    const c = await srv.client('Carla');
    await c.join(code); // no marcó "listo": queda de espectador
    expect((await host.emit('game:start')).ok).toBe(true);
    const s = await host.waitPhase('PLAYING', 1);
    expect(s.players.find((p) => p.id === c.id)?.role).toBe('spectator');

    expect(await b.emit('game:end')).toMatchObject({ ok: false, code: 'NOT_HOST' });
    host.log.splice(0); // solo interesa el estado posterior al corte
    expect((await host.emit('game:end')).ok).toBe(true);
    const back = await host.waitPhase('LOBBY');
    expect(back.players.find((p) => p.id === c.id)?.role).toBe('player');
    expect(await host.emit('game:end')).toMatchObject({ ok: false, code: 'INVALID_PHASE' });
  });

  it('con rondas cerradas salta al podio con esos puntajes', async () => {
    const { host, all } = await lobby();
    expect((await host.emit('game:start')).ok).toBe(true);
    const st = await Promise.all(all.map((x) => x.waitPhase('PLAYING', 1)));
    await Promise.all(all.map((x, i) => fill(x, i, st[i] as RoomSnapshot)));
    expect((await host.emit('round:stop')).ok).toBe(true);
    const vs = await Promise.all(
      all.map((x) => x.waitFor<VoteState>('vote:state', (v) => v.round === 1)),
    );
    await Promise.all(all.map((x, i) => voteAllUp(x, vs[i] as VoteState)));
    const r1 = await host.waitFor<RoundResults>('round:results', (r) => r.round === 1);

    await host.waitPhase('PLAYING', 2);
    expect((await host.emit('game:end')).ok).toBe(true);
    const over = await host.waitFor<GameOver>('game:over');
    expect(over.ranking).toHaveLength(3);
    for (const r of over.ranking) expect(r.score).toBe(r1.totals[r.playerId]);
    await host.waitPhase('GAME_OVER');
  });
});

describe('revancha, marcador de la mesa y silencio', () => {
  /** Juega una partida de 1 ronda hasta el podio. */
  async function playOneGame(all: Client[], host: Client) {
    expect((await host.emit('game:start')).ok).toBe(true);
    const st = await Promise.all(all.map((x) => x.waitPhase('PLAYING', 1)));
    await Promise.all(all.map((x, i) => fill(x, i, st[i] as RoomSnapshot)));
    expect((await host.emit('round:stop')).ok).toBe(true);
    const vs = await Promise.all(
      all.map((x) => x.waitFor<VoteState>('vote:state', (v) => v.round === 1)),
    );
    await Promise.all(all.map((x, i) => voteAllUp(x, vs[i] as VoteState)));
    await Promise.all(all.map((x) => x.waitPhase('GAME_OVER')));
  }
  const one = (): RoomSettingsPatch => ({ ...three(), end: { mode: 'rounds', rounds: 1 } });

  it('el anfitrión arranca otra partida al instante y el marcador cuenta la victoria', async () => {
    const { host, all } = await lobby(one());
    await playOneGame(all, host);
    const over = await host.waitPhase('GAME_OVER');
    expect(over.gamesPlayed).toBe(1);
    expect(over.players.reduce((n, p) => n + p.wins, 0)).toBeGreaterThanOrEqual(1);

    for (const x of all) x.log.splice(0);
    expect((await host.emit('game:start')).ok).toBe(true);
    const next = await host.waitPhase('COUNTDOWN');
    expect(next.round).toBe(1);
    expect(next.gamesPlayed).toBe(1); // el marcador sobrevive a la revancha
  });

  it('si todos piden revancha arranca sola; sin votos del resto no', async () => {
    const { host, b, c, all } = await lobby(one());
    await playOneGame(all, host);

    for (const x of all) x.log.splice(0); // solo interesa lo posterior al podio
    expect(await b.emit('game:rematch', { want: true })).toMatchObject({ ok: true });
    const patch = await host.waitFor<{ players: RoomSnapshot['players'] }>(
      'room:patch',
      (p) => !!p.players?.find((x) => x.id === b.id)?.wantsRematch,
    );
    expect(patch.players.find((x) => x.id === c.id)?.wantsRematch).toBe(false);
    expect(
      host.log.some(
        (e) => e.event === 'room:state' && (e.data as RoomSnapshot).phase === 'COUNTDOWN',
      ),
    ).toBe(false);

    for (const x of all) x.log.splice(0);
    await c.emit('game:rematch', { want: true });
    await host.emit('game:rematch', { want: true });
    const next = await host.waitPhase('COUNTDOWN');
    expect(next.players.every((p) => !p.wantsRematch)).toBe(true);
  });

  it('el anfitrión puede volver a la sala; el resto no', async () => {
    const { host, b, all } = await lobby(one());
    await playOneGame(all, host);
    expect(await b.emit('game:lobby')).toMatchObject({ ok: false, code: 'NOT_HOST' });
    for (const x of all) x.log.splice(0);
    expect((await host.emit('game:lobby')).ok).toBe(true);
    const back = await host.waitPhase('LOBBY');
    expect(back.players.every((p) => p.role === 'player')).toBe(true);
  });

  it('pedir revancha solo vale en la pantalla final', async () => {
    const { b } = await lobby(one());
    expect(await b.emit('game:rematch', { want: true })).toMatchObject({
      ok: false,
      code: 'INVALID_PHASE',
    });
  });

  it('un silenciado no puede escribir ni reaccionar, y puede volver a hablar', async () => {
    const { host, b, c } = await lobby(one());
    expect(await b.emit('host:mute', { playerId: c.id, muted: true })).toMatchObject({
      ok: false,
      code: 'NOT_HOST',
    });
    expect(await host.emit('host:mute', { playerId: host.id, muted: true })).toMatchObject({
      ok: false,
      code: 'VALIDATION',
    });
    expect((await host.emit('host:mute', { playerId: c.id, muted: true })).ok).toBe(true);
    expect(await c.emit('chat:send', { text: 'hola' })).toMatchObject({ ok: false, code: 'MUTED' });
    expect(await c.emit('reaction:send', { emoji: '👏' })).toMatchObject({
      ok: false,
      code: 'MUTED',
    });
    // Sigue pudiendo ver: Beto escribe y Carla lo recibe.
    expect((await b.emit('chat:send', { text: 'ey' })).ok).toBe(true);

    expect((await host.emit('host:mute', { playerId: c.id, muted: false })).ok).toBe(true);
    expect((await c.emit('chat:send', { text: 'ya puedo' })).ok).toBe(true);
  });
});

describe('pausa en los resultados', () => {
  it('pausada no avanza sola; al reanudar sigue; solo el anfitrión', async () => {
    const { host, b, all } = await lobby();
    expect((await host.emit('game:start')).ok).toBe(true);
    const st = await Promise.all(all.map((x) => x.waitPhase('PLAYING', 1)));
    await Promise.all(all.map((x, i) => fill(x, i, st[i] as RoomSnapshot)));
    expect((await host.emit('round:stop')).ok).toBe(true);
    const vs = await Promise.all(
      all.map((x) => x.waitFor<VoteState>('vote:state', (v) => v.round === 1)),
    );
    await Promise.all(all.map((x, i) => voteAllUp(x, vs[i] as VoteState)));
    await host.waitPhase('ROUND_RESULTS', 1);

    expect(await b.emit('round:pause', { paused: true })).toMatchObject({
      ok: false,
      code: 'NOT_HOST',
    });
    expect((await host.emit('round:pause', { paused: true })).ok).toBe(true);
    const paused = await b.waitFor<RoomSnapshot>(
      'room:state',
      (s) => s.phase === 'ROUND_RESULTS' && s.paused,
    );
    expect(paused.phaseEndsAt).toBeNull();

    // Varias veces la duración de los resultados (150 ms): sigue en la misma pantalla.
    await new Promise((r) => setTimeout(r, 600));
    expect(
      host.log.some((l) => l.event === 'room:state' && (l.data as RoomSnapshot).round === 2),
    ).toBe(false);

    host.log.splice(0);
    expect((await host.emit('round:pause', { paused: false })).ok).toBe(true);
    const next = await host.waitPhase('COUNTDOWN', 2);
    expect(next.paused).toBe(false);
  });

  it('solo se pausa en los resultados', async () => {
    const { host } = await lobby();
    expect(await host.emit('round:pause', { paused: true })).toMatchObject({
      ok: false,
      code: 'INVALID_PHASE',
    });
  });
});

describe('votación anónima', () => {
  const anon = (): RoomSettingsPatch => ({
    ...three(),
    voteMode: 'anonymous',
    end: { mode: 'rounds', rounds: 1 },
  });

  it('el anfitrión activa el modo en el lobby', async () => {
    const { host } = await lobby();
    host.log.splice(0);
    expect(
      (await host.emit('room:updateSettings', { settings: { voteMode: 'anonymous' } })).ok,
    ).toBe(true);
    const s = await host.waitFor<RoomSnapshot>(
      'room:state',
      (x) => x.settings.voteMode === 'anonymous',
    );
    expect(s.settings.voteMode).toBe('anonymous');
  });

  it('junta las palabras repetidas, no envía autores y el veredicto vale para todos sus autores', async () => {
    const { host, b, c, all } = await lobby(anon());
    expect((await host.emit('game:start')).ok).toBe(true);
    const st = await Promise.all(all.map((x) => x.waitPhase('PLAYING', 1)));
    const letter = (st[0] as RoomSnapshot).letter as string;
    const cats = (st[0] as RoomSnapshot).settings.categories;
    const first = (cats[0] as { id: string }).id;

    // Ana y Beto ponen la misma palabra en la 1.ª categoría; Carla, otra. El resto es distinto.
    await Promise.all(
      all.map((x, i) => {
        const answers: Record<string, string> = {};
        cats.forEach((cat, k) => {
          answers[cat.id] =
            k === 0 ? (i < 2 ? `${letter}igual` : `${letter}otra`) : answerFor(letter, i, k);
        });
        return x.emit('round:updateAnswers', { round: 1, answers });
      }),
    );
    expect((await host.emit('round:stop')).ok).toBe(true);
    const vs = await Promise.all(
      all.map((x) => x.waitFor<VoteState>('vote:state', (v) => v.round === 1)),
    );

    // Nada del estado enviado delata a los autores.
    const raw = JSON.stringify(vs[2]);
    for (const x of all) expect(raw).not.toContain(x.id);
    for (const e of (vs[2] as VoteState).entries) expect(e.playerId).toBeNull();

    // Una sola entrada por palabra: "igual" (Ana + Beto) y "otra" (Carla).
    const inFirst = (vs[2] as VoteState).entries.filter((e) => e.categoryId === first);
    expect(inFirst).toHaveLength(2);
    const igual = inFirst.find((e) => e.answer.endsWith('igual')) as VoteState['entries'][number];
    expect(igual.repeated).toBe(true);
    expect((vs[0] as VoteState).entries.find((e) => e.key === igual.key)?.mine).toBe(true);
    expect((vs[1] as VoteState).entries.find((e) => e.key === igual.key)?.mine).toBe(true);
    expect(inFirst.find((e) => e.key === igual.key)?.mine).toBe(false);

    // Quien la escribió no la vota (Beto tampoco, aunque no sea "su" entrada visible).
    expect(await host.emit('vote:cast', { key: igual.key, approve: true })).toMatchObject({
      ok: false,
      code: 'VALIDATION',
    });
    expect(await b.emit('vote:cast', { key: igual.key, approve: true })).toMatchObject({
      ok: false,
      code: 'VALIDATION',
    });

    // Todos aprueban todo, salvo Carla, que rechaza "igual".
    for (const [i, x] of all.entries()) {
      for (const e of (vs[i] as VoteState).entries) {
        if (e.mine || e.auto.status === 'invalid') continue;
        const approve = !(x === c && e.key === igual.key);
        expect((await x.emit('vote:cast', { key: e.key, approve })).ok).toBe(true);
      }
    }

    // Los resultados sí revelan al autor, y "igual" queda anulada para sus dos autores.
    const r = await host.waitFor<RoundResults>('round:results', (x) => x.round === 1);
    const cell = (idx: number) =>
      r.scores.find((s) => s.playerId === all[idx]?.id)?.answers[first] as {
        valid: boolean;
        points: number;
      };
    expect(cell(0)).toMatchObject({ valid: false, points: 0 });
    expect(cell(1)).toMatchObject({ valid: false, points: 0 });
    expect(cell(2).valid).toBe(true);
  });

  it('en la votación abierta siguen viniendo los autores', async () => {
    const { host, all } = await lobby();
    expect((await host.emit('game:start')).ok).toBe(true);
    const st = await Promise.all(all.map((x) => x.waitPhase('PLAYING', 1)));
    await Promise.all(all.map((x, i) => fill(x, i, st[i] as RoomSnapshot)));
    expect((await host.emit('round:stop')).ok).toBe(true);
    const v = await host.waitFor<VoteState>('vote:state', (x) => x.round === 1);
    expect(v.entries.every((e) => e.playerId !== null)).toBe(true);
    expect(v.entries.some((e) => e.mine)).toBe(true);
  });
});
