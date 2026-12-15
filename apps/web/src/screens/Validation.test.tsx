import { makeDefaultSettings, type VoteEntry } from '@basta/shared';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useGame } from '../store/game';
import { player, snapshot } from '../test/fixtures';
import Validation from './Validation';

const emitAck = vi.hoisted(() => vi.fn(async () => ({ ok: true as const, data: undefined })));
vi.mock('../lib/socket', () => ({ emitAck }));

function entry(playerId: string, over: Partial<VoteEntry> = {}): VoteEntry {
  return {
    key: `${playerId}|animal`,
    playerId,
    mine: false,
    categoryId: 'animal',
    answer: 'Mono',
    auto: { status: 'ok', reasons: [] },
    repeated: false,
    up: 0,
    down: 0,
    outcome: 'tie',
    myVote: null,
    ...over,
  };
}

function setup(entries: VoteEntry[], selfId = 'a', anonymous = false) {
  const snap = snapshot({
    phase: 'VALIDATING',
    round: 1,
    letter: 'M',
    selfId,
    players: [player('a', { isHost: true }), player('b'), player('c')],
    phaseEndsAt: Date.now() + 30_000,
    settings: {
      ...makeDefaultSettings({ voteMode: anonymous ? 'anonymous' : 'open' }),
      hasPassword: false,
    },
  });
  useGame.getState().applyState(snap);
  useGame.getState().setVote({
    round: 1,
    categories: [{ id: 'animal', label: 'Animal', custom: false }],
    entries: entries.map((e) => ({ ...e, mine: e.mine || e.playerId === selfId })),
    endsAt: Date.now() + 30_000,
  });
  return render(<Validation />);
}

beforeEach(() => useGame.getState().reset());

describe('Validation', () => {
  it('el autor no vota su propia respuesta; los demás sí', () => {
    setup([entry('a'), entry('b')]);
    expect(screen.queryByTestId('vote-up-a-animal')).toBeNull();
    expect(screen.getByTestId('vote-up-b-animal')).toBeInTheDocument();
    expect(screen.getByTestId('vote-down-b-animal')).toBeInTheDocument();
  });

  it('las respuestas inválidas o vacías no son votables', () => {
    setup([
      entry('b', { auto: { status: 'invalid', reasons: ['wrong_letter'] }, answer: 'Perro' }),
      entry('c', { auto: { status: 'empty', reasons: ['empty'] }, answer: '' }),
    ]);
    expect(screen.queryByTestId('vote-up-b-animal')).toBeNull();
    expect(screen.queryByTestId('vote-up-c-animal')).toBeNull();
    expect(screen.getByTestId('chip-invalid-b-animal')).toBeInTheDocument();
  });

  it('muestra chips de repetida y sospechosa', () => {
    setup([
      entry('b', { repeated: true }),
      entry('c', { auto: { status: 'suspicious', reasons: ['too_short'] }, answer: 'M' }),
    ]);
    expect(screen.getByTestId('chip-repeated-b-animal')).toBeInTheDocument();
    expect(screen.getByTestId('chip-suspicious-c-animal')).toBeInTheDocument();
  });

  it('marca el voto propio con aria-pressed', () => {
    setup([entry('b', { myVote: true, up: 1, outcome: 'valid' })]);
    expect(screen.getByTestId('vote-up-b-animal')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('vote-down-b-animal')).toHaveAttribute('aria-pressed', 'false');
  });

  it('solo el anfitrión ve el desempate, y solo con empate con votos', () => {
    const tie = entry('b', { up: 1, down: 1, outcome: 'tie' });
    const { unmount } = setup([tie], 'a');
    expect(screen.getByTestId('override-valid-b-animal')).toBeInTheDocument();
    unmount();
    useGame.getState().reset();
    setup([tie], 'c');
    expect(screen.queryByTestId('override-valid-b-animal')).toBeNull();
  });

  it('sin vote:state muestra skeleton', () => {
    useGame.getState().applyState(snapshot({ phase: 'VALIDATING' }));
    render(<Validation />);
    expect(screen.getByTestId('validation-loading')).toBeInTheDocument();
  });
});

describe('Validation anónima', () => {
  const word = (answer: string, over: Partial<VoteEntry> = {}): VoteEntry =>
    entry('', {
      key: `g|animal|${answer.toLowerCase()}`,
      playerId: null,
      answer,
      ...over,
    });

  beforeEach(() => emitAck.mockClear());

  it('muestra solo la palabra: sin nombres, sin carrusel y con el aviso', () => {
    setup([word('Zapato', { repeated: true }), word('Zed')], 'a', true);
    expect(screen.getByTestId('vote-anonymous-hint')).toBeInTheDocument();
    expect(screen.getByText('Zapato')).toBeInTheDocument();
    expect(screen.getByText('Zed')).toBeInTheDocument();
    for (const name of ['A', 'B', 'C']) expect(screen.queryByText(name)).toBeNull();
    expect(screen.queryByTestId('vote-carousel-nav')).toBeNull();
    // Una palabra repetida sale una sola vez, con su sello.
    expect(screen.getAllByText('Zapato')).toHaveLength(1);
    expect(screen.getByTestId('chip-repeated-g-animal-zapato')).toBeInTheDocument();
  });

  it('la palabra propia no se vota; las demás sí y votan por key', () => {
    setup([word('Zapato', { mine: true }), word('Zed')], 'a', true);
    expect(screen.getByTestId('vote-mine-g-animal-zapato')).toBeInTheDocument();
    expect(screen.queryByTestId('vote-up-g-animal-zapato')).toBeNull();
    fireEvent.click(screen.getByTestId('vote-down-g-animal-zed'));
    expect(emitAck).toHaveBeenCalledWith('vote:cast', { key: 'g|animal|zed', approve: false });
  });

  it('en la votación abierta también manda jugador y categoría (servidores anteriores)', () => {
    setup([entry('b')], 'a', false);
    fireEvent.click(screen.getByTestId('vote-up-b-animal'));
    expect(emitAck).toHaveBeenCalledWith('vote:cast', {
      key: 'b|animal',
      targetPlayerId: 'b',
      categoryId: 'animal',
      approve: true,
    });
  });
});
