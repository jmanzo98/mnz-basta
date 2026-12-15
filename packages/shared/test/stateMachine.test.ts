import { describe, expect, it } from 'vitest';
import {
  canTransition,
  InvalidTransitionError,
  nextAfterResults,
  ROOM_PHASES,
  transition,
  type RoomEvent,
  type RoomPhase,
} from '../src';

describe('máquina de estados', () => {
  it('recorre una ronda completa con BASTA', () => {
    const events: RoomEvent[] = [
      'START_GAME',
      'COUNTDOWN_DONE',
      'LETTER_DRAWN',
      'STOP_PRESSED',
      'GRACE_DONE',
      'VALIDATION_DONE',
    ];
    let phase: RoomPhase = 'LOBBY';
    const visited: RoomPhase[] = [phase];
    for (const e of events) {
      phase = transition(phase, e);
      visited.push(phase);
    }
    expect(visited).toEqual([
      'LOBBY',
      'COUNTDOWN',
      'LETTER_DRAW',
      'PLAYING',
      'STOP_GRACE',
      'VALIDATING',
      'ROUND_RESULTS',
    ]);
  });
  it('fin de tiempo salta la gracia', () => {
    expect(transition('PLAYING', 'TIME_UP')).toBe('VALIDATING');
  });
  it('siguiente ronda, fin y revancha', () => {
    expect(transition('ROUND_RESULTS', 'NEXT_ROUND')).toBe('COUNTDOWN');
    expect(transition('ROUND_RESULTS', 'FINISH')).toBe('GAME_OVER');
    expect(transition('GAME_OVER', 'REMATCH')).toBe('LOBBY');
  });
  it('ABORT vuelve al lobby salvo desde LOBBY y GAME_OVER', () => {
    for (const p of ROOM_PHASES) {
      expect(canTransition(p, 'ABORT')).toBe(p !== 'LOBBY' && p !== 'GAME_OVER');
    }
    expect(transition('PLAYING', 'ABORT')).toBe('LOBBY');
  });
  it('END_EARLY lleva al podio solo desde fases de juego', () => {
    for (const p of ROOM_PHASES) {
      expect(canTransition(p, 'END_EARLY')).toBe(p !== 'LOBBY' && p !== 'GAME_OVER');
    }
    expect(transition('PLAYING', 'END_EARLY')).toBe('GAME_OVER');
  });
  it('rechaza transiciones inválidas', () => {
    expect(canTransition('LOBBY', 'STOP_PRESSED')).toBe(false);
    expect(() => transition('LOBBY', 'STOP_PRESSED')).toThrow(InvalidTransitionError);
    expect(() => transition('VALIDATING', 'STOP_PRESSED')).toThrow(/VALIDATING/);
  });
});

describe('nextAfterResults', () => {
  it('modo rondas', () => {
    expect(nextAfterResults({ mode: 'rounds', rounds: 3 }, 2, {}, 10)).toBe('NEXT_ROUND');
    expect(nextAfterResults({ mode: 'rounds', rounds: 3 }, 3, {}, 10)).toBe('FINISH');
  });
  it('modo puntos', () => {
    const end = { mode: 'points', targetPoints: 100 } as const;
    expect(nextAfterResults(end, 2, { a: 90, b: 50 }, 10)).toBe('NEXT_ROUND');
    expect(nextAfterResults(end, 2, { a: 100 }, 10)).toBe('FINISH');
    expect(nextAfterResults(end, 1, {}, 10)).toBe('NEXT_ROUND');
  });
  it('sin letras restantes termina siempre', () => {
    expect(nextAfterResults({ mode: 'rounds', rounds: 9 }, 1, {}, 0)).toBe('FINISH');
  });
});
