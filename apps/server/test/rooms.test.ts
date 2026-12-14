import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { PublicRoomInfo, RoomSnapshot } from '@basta/shared';
import { startServer, type TestServer } from './helpers';

let srv: TestServer;
beforeEach(async () => {
  srv = await startServer();
});
afterEach(async () => {
  await srv.stop();
});

const cats = [
  { id: 'name', label: 'Nombre', custom: false },
  { id: 'animal', label: 'Animal', custom: false },
  { id: 'color', label: 'Color', custom: false },
];
const quick = { categories: cats, roundSeconds: null, end: { mode: 'rounds' as const, rounds: 2 } };

describe('salas', () => {
  it('crear, unirse, listo, expulsar y salir', async () => {
    const a = await srv.client('Ana');
    const code = await a.create(quick);
    expect(code).toMatch(/^[A-Z2-9]{6}$/);
    expect(a.state?.hostId).toBe(a.id);

    const b = await srv.client('Beto');
    const joined = await b.join(code.toLowerCase());
    expect(joined.ok).toBe(true);
    await a.waitFor<RoomSnapshot>('room:state', (s) => s.players.length === 2);

    // No hay inicio con un solo jugador listo.
    expect(await a.emit('game:start')).toMatchObject({ ok: false, code: 'NOT_ENOUGH_PLAYERS' });
    await b.emit('player:ready', { ready: true });
    await a.waitFor('room:patch', (p: { players: { id: string; ready: boolean }[] }) =>
      p.players.some((x) => x.id === b.id && x.ready),
    );

    // Solo el anfitrión expulsa.
    expect(await b.emit('host:kick', { playerId: a.id })).toMatchObject({
      ok: false,
      code: 'NOT_HOST',
    });
    expect((await a.emit('host:kick', { playerId: b.id })).ok).toBe(true);
    await b.waitFor('error', (e: { code: string }) => e.code === 'KICKED');
    expect(await b.join(code)).toMatchObject({ ok: false, code: 'KICKED' });
    expect((await a.emit('room:leave')).ok).toBe(true);
    expect(await a.emit('game:start')).toMatchObject({ ok: false, code: 'NOT_IN_ROOM' });
  });

  it('contraseña, sala llena y sala inexistente', async () => {
    const a = await srv.client('Ana');
    const code = await a.create({ ...quick, password: 'secreto', maxPlayers: 2 });
    const b = await srv.client('Beto');
    expect(await b.join(code)).toMatchObject({ ok: false, code: 'WRONG_PASSWORD' });
    expect(await b.join(code, 'otra')).toMatchObject({ ok: false, code: 'WRONG_PASSWORD' });
    expect((await b.join(code, 'secreto')).ok).toBe(true);
    const c = await srv.client('Carla');
    const full = await c.join(code, 'secreto');
    // Con la sala llena entra como espectador (maxSpectators por defecto = 10).
    expect(full.ok && full.data.snapshot.players.find((p) => p.id === c.id)?.role).toBe(
      'spectator',
    );
    expect(await c.join('ZZZZZZ')).toMatchObject({ ok: false, code: 'ROOM_NOT_FOUND' });
  });

  it('transferencia manual y automática del anfitrión (al más antiguo)', async () => {
    const a = await srv.client('Ana');
    const code = await a.create(quick);
    const b = await srv.client('Beto');
    await b.join(code);
    const c = await srv.client('Carla');
    await c.join(code);

    expect(await b.emit('host:transfer', { playerId: c.id })).toMatchObject({
      ok: false,
      code: 'NOT_HOST',
    });
    expect((await a.emit('host:transfer', { playerId: b.id })).ok).toBe(true);
    await c.waitFor<RoomSnapshot>('room:state', (s) => s.hostId === b.id);

    // B (anfitrión) se va → pasa a A, el más antiguo.
    await b.emit('room:leave');
    const s = await c.waitFor<RoomSnapshot>(
      'room:state',
      (x) => x.hostId === a.id && x.players.length === 2,
    );
    expect(s.players.map((p) => p.id).sort()).toEqual([a.id, c.id].sort());
  });

  it('configuración: solo el anfitrión, validada y solo en el lobby', async () => {
    const a = await srv.client('Ana');
    const code = await a.create(quick);
    const b = await srv.client('Beto');
    await b.join(code);
    expect(await b.emit('room:updateSettings', { settings: { maxPlayers: 4 } })).toMatchObject({
      ok: false,
      code: 'NOT_HOST',
    });
    expect(await a.emit('room:updateSettings', { settings: { maxPlayers: 99 } })).toMatchObject({
      ok: false,
      code: 'VALIDATION',
    });
    expect(await a.emit('room:updateSettings', { settings: { letters: ['A'] } })).toMatchObject({
      ok: false,
      code: 'VALIDATION',
    });
    expect(
      (await a.emit('room:updateSettings', { settings: { maxPlayers: 5, name: '<b>Mi sala</b>' } }))
        .ok,
    ).toBe(true);
    const s = await b.waitFor<RoomSnapshot>('room:state', (x) => x.settings.maxPlayers === 5);
    expect(s.settings.name).toBe('Mi sala');
    expect(JSON.stringify(s.settings)).not.toContain('password"');
  });

  it('rechaza payloads inválidos y no-objetos', async () => {
    const a = await srv.client('Ana');
    expect(await a.emit('room:create', { guest: {}, settings: {} })).toMatchObject({
      ok: false,
      code: 'VALIDATION',
    });
    expect(await a.emit('room:join', { code: 'x' })).toMatchObject({
      ok: false,
      code: 'VALIDATION',
    });
    expect(await a.emit('chat:send', { text: 123 })).toMatchObject({
      ok: false,
      code: 'VALIDATION',
    });
    expect(await a.emit('player:ready', 'nope')).toMatchObject({ ok: false, code: 'VALIDATION' });
    expect(await a.emit('vote:cast', { targetPlayerId: 'x' })).toMatchObject({
      ok: false,
      code: 'VALIDATION',
    });
    expect(await a.emit('round:stop')).toMatchObject({ ok: false, code: 'NOT_IN_ROOM' });
  });

  it('sincroniza el avatar elegido con el resto de la sala y rechaza ids inválidos', async () => {
    const a = await srv.client('Ana');
    const code = await a.create(quick);
    const b = await srv.client('Beto');
    b.guest.avatarId = 'unicornio';
    expect((await b.join(code)).ok).toBe(true);
    const s = await a.waitFor<RoomSnapshot>('room:state', (x) => x.players.length === 2);
    expect(s.players.find((p) => p.id === b.id)?.avatarId).toBe('unicornio');
    expect(s.players.find((p) => p.id === a.id)?.avatarId).toBe('gato');
    const c = await srv.client('Carla');
    const bad = await c.emit('room:join', { guest: { ...c.guest, avatarId: 'dragon' }, code });
    expect(bad).toMatchObject({ ok: false, code: 'VALIDATION' });
  });

  it('rechaza crear con un guestId distinto al de la sesión', async () => {
    const a = await srv.client('Ana');
    const res = await a.emit('room:create', {
      guest: { ...a.guest, guestId: 'otro-guest-1234' },
      settings: { ...quick },
    });
    expect(res.ok).toBe(false);
  });

  it('un guestId inválido no puede conectar', async () => {
    await expect(srv.client('X', '!')).rejects.toBeTruthy();
  });
});

describe('chat y reacciones', () => {
  it('envía, sanea, filtra groserías y limita la tasa', async () => {
    const a = await srv.client('Ana');
    const code = await a.create(quick);
    const b = await srv.client('Beto');
    await b.join(code);

    expect((await a.emit('chat:send', { text: ' <b>hola</b> mierda ' })).ok).toBe(true);
    const msg = await b.waitFor<{ text: string; kind: string }>(
      'chat:message',
      (m) => m.kind === 'user',
    );
    expect(msg.text).toBe('hola ******');

    let limited = false;
    for (let i = 0; i < 12; i++) {
      const r = await a.emit('chat:send', { text: `m${i}` });
      if (!r.ok && r.code === 'RATE_LIMITED') limited = true;
    }
    expect(limited).toBe(true);
    expect(
      a.log.some(
        (l) => l.event === 'chat:message' && (l.data as { kind: string }).kind === 'system',
      ),
    ).toBe(true);
  });

  it('las reacciones solo se permiten fuera de la ronda', async () => {
    const a = await srv.client('Ana');
    const code = await a.create(quick);
    const b = await srv.client('Beto');
    await b.join(code);
    await b.emit('player:ready', { ready: true });
    expect((await b.emit('reaction:send', { emoji: '🔥' })).ok).toBe(true);
    await a.waitFor('room:reaction');
    expect(await a.emit('reaction:send', { emoji: '💩' })).toMatchObject({
      ok: false,
      code: 'VALIDATION',
    });
    await a.emit('game:start');
    await a.waitPhase('PLAYING', 1);
    expect(await a.emit('reaction:send', { emoji: '🔥' })).toMatchObject({
      ok: false,
      code: 'INVALID_PHASE',
    });
  });
});

describe('reconexión', () => {
  it('recupera lugar y respuestas al recargar durante la ronda', async () => {
    const a = await srv.client('Ana');
    const code = await a.create(quick);
    const b = await srv.client('Beto');
    await b.join(code);
    await b.emit('player:ready', { ready: true });
    await a.emit('game:start');
    const s = await a.waitPhase('PLAYING', 1);
    const letter = s.letter as string;
    await a.emit('round:updateAnswers', {
      round: 1,
      answers: { name: `${letter}ana`, animal: `${letter}oso` },
    });

    // "Recarga": se cierra el socket y se abre uno nuevo con el mismo guestId.
    a.socket.disconnect();
    await b.waitFor('room:patch', (p: { players: { id: string; connected: boolean }[] }) =>
      p.players.some((x) => x.id === a.id && !x.connected),
    );
    const a2 = await srv.client('Ana', a.id);
    const res = await a2.join(code);
    expect(res.ok).toBe(true);
    const snap = res.ok ? res.data.snapshot : null;
    expect(snap?.phase).toBe('PLAYING');
    expect(snap?.hostId).toBe(a.id);
    expect(snap?.myAnswers).toEqual({ name: `${letter}ana`, animal: `${letter}oso` });
    expect(snap?.players.find((p) => p.id === a.id)?.connected).toBe(true);
    // Y puede seguir jugando.
    expect(
      (await a2.emit('round:updateAnswers', { round: 1, answers: { color: `${letter}ojo` } })).ok,
    ).toBe(true);
  });

  it('una conexión nueva reemplaza a la anterior sin marcar desconexión', async () => {
    const a = await srv.client('Ana');
    const code = await a.create(quick);
    const b = await srv.client('Beto');
    await b.join(code);
    const a2 = await srv.client('Ana', a.id);
    expect((await a2.join(code)).ok).toBe(true);
    await new Promise((r) => setTimeout(r, 100));
    expect(b.state?.players.find((p) => p.id === a.id)?.connected).toBe(true);
  });

  it('pasada la ventana de reconexión se libera el lugar y se transfiere el anfitrión', async () => {
    const a = await srv.client('Ana');
    const code = await a.create(quick);
    const b = await srv.client('Beto');
    await b.join(code);
    a.socket.disconnect();
    const s = await b.waitFor<RoomSnapshot>(
      'room:state',
      (x) => x.hostId === b.id && x.players.length === 1,
      5000,
    );
    expect(s.players[0]?.id).toBe(b.id);
  });

  it('la sala se elimina cuando nadie vuelve', async () => {
    const a = await srv.client('Ana');
    const code = await a.create({ ...quick, visibility: 'public' });
    a.socket.disconnect();
    await new Promise((r) => setTimeout(r, 600));
    const b = await srv.client('Beto');
    expect(await b.join(code)).toMatchObject({ ok: false, code: 'ROOM_NOT_FOUND' });
  });

  it('entrar a mitad de partida deja como espectador y se promueve en la siguiente ronda', async () => {
    const a = await srv.client('Ana');
    const code = await a.create(quick);
    const b = await srv.client('Beto');
    await b.join(code);
    await b.emit('player:ready', { ready: true });
    await a.emit('game:start');
    await a.waitPhase('PLAYING', 1);

    const late = await srv.client('Tarde');
    const res = await late.join(code);
    expect(res.ok && res.data.snapshot.players.find((p) => p.id === late.id)?.role).toBe(
      'spectator',
    );
    expect(await late.emit('round:stop')).toMatchObject({ ok: false });

    // La ronda 1 no tiene límite de tiempo: se cierra con BASTA para pasar a la siguiente.
    const st = a.state as RoomSnapshot;
    const letter = st.letter as string;
    await a.emit('round:updateAnswers', {
      round: 1,
      answers: { name: `${letter}a`, animal: `${letter}b`, color: `${letter}c` },
    });
    await a.emit('round:stop');
    const next = await late.waitFor<RoomSnapshot>(
      'room:state',
      (x) => x.round === 2 && x.players.find((p) => p.id === late.id)?.role === 'player',
      12_000,
    );
    expect(next.players.find((p) => p.id === late.id)?.role).toBe('player');
  });
});

describe('HTTP', () => {
  it('health, lista pública, partida rápida, perfil y sets', async () => {
    const health = await fetch(`${srv.url}/health`);
    expect(health.status).toBe(200);
    expect(health.headers.get('x-content-type-options')).toBe('nosniff'); // helmet
    expect(((await health.json()) as { status: string }).status).toBe('ok');

    expect((await fetch(`${srv.url}/api/rooms/quick`, { method: 'POST' })).status).toBe(404);

    const a = await srv.client('Ana');
    const code = await a.create({ ...quick, name: 'Sala pública' });
    const priv = await srv.client('Priv');
    await priv.create({ ...quick, visibility: 'private' });

    const rooms = (await (await fetch(`${srv.url}/api/rooms`)).json()) as PublicRoomInfo[];
    expect(rooms).toHaveLength(1);
    expect(rooms[0]).toMatchObject({
      code,
      name: 'Sala pública',
      players: 1,
      phase: 'LOBBY',
      hasPassword: false,
    });
    expect(await (await fetch(`${srv.url}/api/rooms/quick`, { method: 'POST' })).json()).toEqual({
      code,
    });

    const gid = 'guest-http-1234';
    expect((await fetch(`${srv.url}/api/guests/${gid}/profile`)).status).toBe(404);
    const put = await fetch(`${srv.url}/api/guests/${gid}/profile`, {
      method: 'PUT',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        nickname: '<i>Ana</i>',
        avatarId: 'robot',
      }),
    });
    expect(put.status).toBe(200);
    expect(
      ((await (await fetch(`${srv.url}/api/guests/${gid}/profile`)).json()) as { nickname: string })
        .nickname,
    ).toBe('Ana');
    expect(
      (
        await fetch(`${srv.url}/api/guests/${gid}/profile`, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ nickname: '' }),
        })
      ).status,
    ).toBe(400);
    expect((await fetch(`${srv.url}/api/guests/%21/profile`)).status).toBe(400);

    const set = { name: 'Mi set', categories: cats };
    const post = await fetch(`${srv.url}/api/guests/${gid}/category-sets`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(set),
    });
    expect(post.status).toBe(201);
    expect(await (await fetch(`${srv.url}/api/guests/${gid}/category-sets`)).json()).toEqual([set]);
    expect(
      (await fetch(`${srv.url}/api/guests/${gid}/category-sets/Mi%20set`, { method: 'DELETE' }))
        .status,
    ).toBe(204);
    expect(
      (await fetch(`${srv.url}/api/guests/${gid}/category-sets/Mi%20set`, { method: 'DELETE' }))
        .status,
    ).toBe(404);
    expect(
      (
        await fetch(`${srv.url}/api/guests/${gid}/category-sets`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ name: 'x', categories: [] }),
        })
      ).status,
    ).toBe(400);
    expect((await fetch(`${srv.url}/nope`)).status).toBe(404);
  });
});
