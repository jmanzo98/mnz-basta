import { makeDefaultSettings, type PlayerPublic, type RoomSnapshot } from '@basta/shared';

export function player(id: string, over: Partial<PlayerPublic> = {}): PlayerPublic {
  return {
    id,
    nickname: id.toUpperCase(),
    avatarId: 'zorro',
    role: 'player',
    ready: false,
    connected: true,
    isHost: false,
    score: 0,
    filledCount: 0,
    joinedAt: 1,
    ...over,
  };
}

export function snapshot(over: Partial<RoomSnapshot> = {}): RoomSnapshot {
  return {
    code: 'ABC234',
    phase: 'LOBBY',
    settings: { ...makeDefaultSettings(), hasPassword: false },
    players: [player('a', { isHost: true }), player('b')],
    hostId: 'a',
    selfId: 'a',
    round: 0,
    letter: null,
    usedLetters: [],
    phaseEndsAt: null,
    myAnswers: {},
    serverNow: Date.now(),
    ...over,
  };
}
