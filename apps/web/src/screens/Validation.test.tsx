import type { VoteEntry } from '@basta/shared';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { useGame } from '../store/game';
import { player, snapshot } from '../test/fixtures';
import Validation from './Validation';

function entry(playerId: string, over: Partial<VoteEntry> = {}): VoteEntry {
  return {
    playerId,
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

function setup(entries: VoteEntry[], selfId = 'a') {
  const snap = snapshot({
    phase: 'VALIDATING',
    round: 1,
    letter: 'M',
    selfId,
    players: [player('a', { isHost: true }), player('b'), player('c')],
    phaseEndsAt: Date.now() + 30_000,
  });
  useGame.getState().applyState(snap);
  useGame.getState().setVote({
    round: 1,
    categories: [{ id: 'animal', label: 'Animal', custom: false }],
    entries,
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
