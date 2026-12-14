import { beforeEach, describe, expect, it } from 'vitest';
import { snapshot } from '../test/fixtures';
import { selectSelf, useGame } from './game';

beforeEach(() => useGame.getState().reset());

describe('game store', () => {
  it('applyState guarda el snapshot y calcula el desfase de reloj', () => {
    const s = snapshot({ serverNow: Date.now() + 5000 });
    useGame.getState().applyState(s);
    expect(useGame.getState().snapshot?.code).toBe('ABC234');
    expect(useGame.getState().clockOffset).toBeGreaterThan(4000);
    expect(selectSelf(useGame.getState().snapshot)?.id).toBe('a');
  });

  it('restaura las respuestas del servidor al recargar (mismo round, locales vacías)', () => {
    useGame
      .getState()
      .applyState(snapshot({ phase: 'PLAYING', round: 1, myAnswers: { name: 'Ana' } }));
    expect(useGame.getState().answers).toEqual({ name: 'Ana' });
  });

  it('no pisa las respuestas locales en curso con un snapshot de la misma ronda', () => {
    const g = useGame.getState();
    g.applyState(snapshot({ phase: 'PLAYING', round: 1 }));
    g.setAnswer('name', 'Mario');
    g.applyState(snapshot({ phase: 'PLAYING', round: 1, myAnswers: { name: '' } }));
    expect(useGame.getState().answers.name).toBe('Mario');
  });

  it('reinicia respuestas y limpia la ronda al cambiar de ronda', () => {
    const g = useGame.getState();
    g.applyState(snapshot({ phase: 'PLAYING', round: 1 }));
    g.setAnswer('name', 'Mario');
    g.setVote({ round: 1, categories: [], entries: [], endsAt: 0 });
    g.applyState(snapshot({ phase: 'COUNTDOWN', round: 2 }));
    expect(useGame.getState().answers).toEqual({});
    expect(useGame.getState().vote).toBeNull();
  });

  it('applyPatch fusiona jugadores sin tocar el resto', () => {
    const g = useGame.getState();
    g.applyState(snapshot());
    const players = snapshot().players.map((p) => ({ ...p, filledCount: 3 }));
    g.applyPatch({ players });
    expect(useGame.getState().snapshot?.players[0]?.filledCount).toBe(3);
    expect(useGame.getState().snapshot?.code).toBe('ABC234');
  });

  it('applyPatch sin snapshot se ignora', () => {
    useGame.getState().applyPatch({ round: 9 });
    expect(useGame.getState().snapshot).toBeNull();
  });

  it('syncClock ajusta el desfase con round:tick', () => {
    const g = useGame.getState();
    const end = Date.now() + 10_000;
    g.syncClock(end, 8000);
    // restan 8 s según el servidor → el reloj del servidor va 2 s por delante del cliente
    expect(useGame.getState().clockOffset).toBeGreaterThan(1500);
  });

  it('chat sin duplicados y reacciones acotadas', () => {
    const g = useGame.getState();
    const m = { id: '1', kind: 'user' as const, playerId: 'a', nickname: 'A', text: 'hola', at: 1 };
    g.addChat(m);
    g.addChat(m);
    expect(useGame.getState().chat).toHaveLength(1);
    for (let i = 0; i < 30; i++) g.addReaction('a', '🔥');
    expect(useGame.getState().reactions.length).toBeLessThanOrEqual(21);
  });

  it('setKicked limpia la sala', () => {
    useGame.getState().applyState(snapshot());
    useGame.getState().setKicked();
    expect(useGame.getState().snapshot).toBeNull();
    expect(useGame.getState().kicked).toBe(true);
  });
});
