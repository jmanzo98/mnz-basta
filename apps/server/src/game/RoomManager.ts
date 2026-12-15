import { randomUUID } from 'node:crypto';
import {
  LETTERS,
  LIMITS,
  accumulateTotals,
  applySettingsPatch,
  availableLetters,
  drawLetter,
  finalizeVerdict,
  nextAfterResults,
  rankPlayers,
  sanitizeText,
  scoreRound,
  tallyVotes,
  transition,
  InvalidTransitionError,
  type ChatMessage,
  type GuestProfile,
  type Letter,
  type PublicRoomInfo,
  type ReactionEmoji,
  type RoomEvent,
  type RoomPhase,
  type RoomSettings,
  type RoomSettingsPatch,
  type RoomSnapshot,
  type RoundResults,
} from '@basta/shared';
import type { Logger } from 'pino';
import type { Timing } from '../config';
import { generateRoomCode } from '../domain/code';
import { maskProfanity } from '../domain/profanity';
import {
  alivePlayers,
  buildSnapshot,
  buildUnits,
  buildVoteState,
  isFilled,
  participants,
  publicPlayers,
} from '../domain/snapshot';
import type { PlayerState, RoomState } from '../domain/types';
import { GameError } from '../errors';
import type { Persistence } from '../persistence/Persistence';
import type { RoomStore } from '../store/RoomStore';
import type { Emitter } from './Emitter';
import { computeStats } from './stats';

export interface ManagerDeps {
  store: RoomStore;
  persistence: Persistence;
  emitter: Emitter;
  logger: Logger;
  timing: Timing;
  rng?: () => number;
  now?: () => number;
}

/** Referencia a lo que se vota: `key` (actual) o jugador + categoría (clientes anteriores). */
export interface VoteRef {
  key?: string | undefined;
  targetPlayerId?: string | undefined;
  categoryId?: string | undefined;
}

interface RoomTimers {
  phase?: NodeJS.Timeout;
  tick?: NodeJS.Timeout;
  lock?: NodeJS.Timeout;
  disconnect: Map<string, NodeJS.Timeout>;
}

const CHAT_HISTORY = 50;
const REACTION_PHASES = new Set<RoomPhase>(['LOBBY', 'VALIDATING', 'ROUND_RESULTS', 'GAME_OVER']);
const TICK_PHASES = new Set<RoomPhase>([
  'COUNTDOWN',
  'PLAYING',
  'STOP_GRACE',
  'VALIDATING',
  'ROUND_RESULTS',
]);

export class RoomManager {
  private readonly store: RoomStore;
  private readonly persistence: Persistence;
  private readonly emitter: Emitter;
  private readonly log: Logger;
  private readonly timing: Timing;
  private readonly rng: () => number;
  private readonly clock: () => number;

  private readonly locks = new Map<string, Promise<void>>();
  private readonly codes = new Set<string>();
  /** playerId (guestId) → código de la sala en la que está. */
  private readonly index = new Map<string, string>();
  private readonly timers = new Map<string, RoomTimers>();
  private readonly destroyed = new WeakSet<RoomState>();

  constructor(deps: ManagerDeps) {
    this.store = deps.store;
    this.persistence = deps.persistence;
    this.emitter = deps.emitter;
    this.log = deps.logger;
    this.timing = deps.timing;
    this.rng = deps.rng ?? Math.random;
    this.clock = deps.now ?? Date.now;
  }

  // ───────────────────────── infraestructura ─────────────────────────

  private now(): number {
    return this.clock();
  }

  private sec(seconds: number): number {
    return (seconds * 1000) / this.timing.timeScale;
  }

  private async locked<T>(code: string, fn: () => Promise<T>): Promise<T> {
    const prev = this.locks.get(code) ?? Promise.resolve();
    const run = prev.then(fn);
    const tail = run.then(
      () => undefined,
      () => undefined,
    );
    this.locks.set(code, tail);
    void tail.then(() => {
      if (this.locks.get(code) === tail) this.locks.delete(code);
    });
    return run;
  }

  private async mutate<T>(code: string, fn: (room: RoomState) => T | Promise<T>): Promise<T> {
    return this.locked(code, async () => {
      const room = await this.store.get(code);
      if (!room) throw new GameError('ROOM_NOT_FOUND', 'La sala no existe');
      const result = await fn(room);
      if (!this.destroyed.has(room)) await this.store.save(room);
      return result;
    });
  }

  private async asPlayer<T>(
    playerId: string,
    fn: (room: RoomState, player: PlayerState) => T | Promise<T>,
  ): Promise<T> {
    const code = this.index.get(playerId);
    if (!code) throw new GameError('NOT_IN_ROOM', 'No estás en una sala');
    return this.mutate(code, (room) => {
      const player = room.players.find((p) => p.id === playerId);
      if (!player || player.left) throw new GameError('NOT_IN_ROOM', 'No estás en una sala');
      return fn(room, player);
    });
  }

  private requireHost(room: RoomState, player: PlayerState): void {
    if (room.hostId !== player.id)
      throw new GameError('NOT_HOST', 'Solo el anfitrión puede hacerlo');
  }

  private timersFor(code: string): RoomTimers {
    let t = this.timers.get(code);
    if (!t) {
      t = { disconnect: new Map() };
      this.timers.set(code, t);
    }
    return t;
  }

  private clearPhaseTimers(code: string): void {
    const t = this.timers.get(code);
    if (!t) return;
    clearTimeout(t.phase);
    clearInterval(t.tick);
    clearTimeout(t.lock);
    t.phase = t.tick = t.lock = undefined;
  }

  private clearDisconnectTimer(code: string, playerId: string): void {
    const t = this.timers.get(code);
    const h = t?.disconnect.get(playerId);
    if (h) clearTimeout(h);
    t?.disconnect.delete(playerId);
  }

  private destroy(room: RoomState): void {
    this.clearPhaseTimers(room.code);
    const t = this.timers.get(room.code);
    t?.disconnect.forEach((h) => clearTimeout(h));
    this.timers.delete(room.code);
    for (const p of room.players) {
      if (this.index.get(p.id) === room.code) this.index.delete(p.id);
      this.emitter.detach(p.id, room.code);
    }
    this.codes.delete(room.code);
    this.destroyed.add(room);
    void this.store.delete(room.code);
    this.log.info({ room: room.code }, 'room destroyed');
  }

  // ───────────────────────── publicación ─────────────────────────

  private publish(room: RoomState): void {
    const now = this.now();
    for (const p of room.players) {
      if (p.connected && !p.left) {
        this.emitter.toPlayer(p.id, 'room:state', buildSnapshot(room, p.id, now));
      }
    }
  }

  private patchPlayers(room: RoomState): void {
    this.emitter.toRoom(room.code, 'room:patch', { players: publicPlayers(room) });
  }

  private broadcastVoteState(room: RoomState): void {
    for (const p of room.players) {
      if (p.connected && !p.left)
        this.emitter.toPlayer(p.id, 'vote:state', buildVoteState(room, p.id));
    }
  }

  /** Mensaje de sistema con clave: el cliente lo traduce (`@sys:{"k":…,"a":[…]}`). */
  private sys(room: RoomState, key: string, ...args: string[]): void {
    this.system(room, `@sys:${JSON.stringify({ k: key, a: args })}`);
  }

  private system(room: RoomState, text: string): void {
    const message: ChatMessage = {
      id: randomUUID(),
      kind: 'system',
      playerId: null,
      nickname: null,
      text,
      at: this.now(),
    };
    this.pushChat(room, message);
  }

  private pushChat(room: RoomState, message: ChatMessage): void {
    room.chat.push(message);
    if (room.chat.length > CHAT_HISTORY) room.chat.splice(0, room.chat.length - CHAT_HISTORY);
    this.emitter.toRoom(room.code, 'chat:message', message);
  }

  // ───────────────────────── salas: alta, unión, salida ─────────────────────────

  async createRoom(guest: GuestProfile, settings: RoomSettings): Promise<RoomSnapshot> {
    await this.leaveIfPresent(guest.guestId);
    const now = this.now();
    const code = generateRoomCode((c) => this.codes.has(c));
    this.codes.add(code);
    const room: RoomState = {
      code,
      settings,
      phase: 'LOBBY',
      hostId: guest.guestId,
      players: [this.newPlayer(guest, 'player', now)],
      round: 0,
      letter: null,
      usedLetters: [],
      phaseStartedAt: now,
      phaseEndsAt: null,
      answers: {},
      stoppedBy: null,
      votes: {},
      overrides: {},
      totals: {},
      history: [],
      chat: [],
      kicked: [],
      muted: [],
      rematchVotes: [],
      wins: {},
      gamesPlayed: 0,
      paused: false,
      createdAt: now,
    };
    await this.store.save(room);
    this.index.set(guest.guestId, code);
    this.emitter.attach(guest.guestId, code);
    this.log.info({ room: code }, 'room created');
    return buildSnapshot(room, guest.guestId, now);
  }

  async joinRoom(guest: GuestProfile, code: string, password?: string): Promise<RoomSnapshot> {
    const current = this.index.get(guest.guestId);
    if (current && current !== code) await this.leaveIfPresent(guest.guestId);

    return this.mutate(code, (room) => {
      const id = guest.guestId;
      if (room.kicked.includes(id)) throw new GameError('KICKED', 'Fuiste expulsado de esta sala');
      const now = this.now();
      const existing = room.players.find((p) => p.id === id);

      if (existing) {
        // Reconexión: recupera su lugar sin pedir contraseña.
        if (existing.left) {
          existing.left = false;
          existing.role = 'spectator';
          existing.ready = false;
        }
        existing.connected = true;
        existing.disconnectedAt = null;
        existing.nickname = guest.nickname;
        existing.avatarId = guest.avatarId;
        this.clearDisconnectTimer(code, id);
      } else {
        if (room.settings.password !== null && password !== room.settings.password) {
          throw new GameError('WRONG_PASSWORD', 'Contraseña incorrecta');
        }
        const alive = alivePlayers(room);
        const playerCount = alive.filter((p) => p.role === 'player').length;
        const spectatorCount = alive.length - playerCount;
        let role: PlayerState['role'] = 'spectator';
        if (room.phase === 'LOBBY' && playerCount < room.settings.maxPlayers) role = 'player';
        if (role === 'spectator' && spectatorCount >= room.settings.maxSpectators) {
          throw new GameError('ROOM_FULL', 'La sala está llena');
        }
        room.players.push(this.newPlayer(guest, role, now));
        this.sys(room, 'joined', guest.nickname);
      }

      this.index.set(id, code);
      this.emitter.attach(id, code);
      this.publish(room);
      this.patchPlayers(room);
      this.resync(room, id);
      return buildSnapshot(room, id, now);
    });
  }

  /** Reenvía al que entra/reconecta lo que normalmente llega por eventos puntuales. */
  private resync(room: RoomState, playerId: string): void {
    if (room.phase === 'VALIDATING' && this.lockedForVoting(room)) {
      this.emitter.toPlayer(playerId, 'vote:state', buildVoteState(room, playerId));
    }
    const last = room.history.at(-1);
    if (room.phase === 'ROUND_RESULTS' && last)
      this.emitter.toPlayer(playerId, 'round:results', last);
    if (room.phase === 'GAME_OVER') {
      this.emitter.toPlayer(playerId, 'game:over', {
        ranking: rankPlayers(room.totals),
        stats: computeStats(room.history),
      });
    }
  }

  async leave(playerId: string): Promise<void> {
    await this.asPlayer(playerId, (room, p) => this.removePlayer(room, p, 'leave'));
  }

  private async leaveIfPresent(playerId: string): Promise<void> {
    if (!this.index.has(playerId)) return;
    try {
      await this.leave(playerId);
    } catch (e) {
      if (!(e instanceof GameError)) throw e;
      this.index.delete(playerId);
    }
  }

  async disconnect(playerId: string): Promise<void> {
    const code = this.index.get(playerId);
    if (!code) return;
    try {
      await this.mutate(code, (room) => {
        const p = room.players.find((x) => x.id === playerId);
        if (!p || p.left || !p.connected) return;
        p.connected = false;
        p.disconnectedAt = this.now();
        this.scheduleExpiry(room.code, playerId, this.timing.reconnectWindowMs);
        this.patchPlayers(room);
      });
    } catch (e) {
      if (!(e instanceof GameError)) throw e;
    }
  }

  private scheduleExpiry(code: string, playerId: string, delayMs: number): void {
    this.clearDisconnectTimer(code, playerId);
    const handle = setTimeout(() => {
      this.mutate(code, (room) => {
        const p = room.players.find((x) => x.id === playerId);
        if (p && !p.left && !p.connected) this.removePlayer(room, p, 'timeout');
      }).catch((e: unknown) => this.logError(e, 'expire'));
    }, delayMs);
    handle.unref();
    this.timersFor(code).disconnect.set(playerId, handle);
  }

  private removePlayer(
    room: RoomState,
    p: PlayerState,
    reason: 'leave' | 'timeout' | 'kick',
  ): void {
    this.clearDisconnectTimer(room.code, p.id);
    this.emitter.detach(p.id, room.code);
    if (this.index.get(p.id) === room.code) this.index.delete(p.id);

    const wasHost = room.hostId === p.id;
    if (room.phase === 'LOBBY') {
      room.players = room.players.filter((x) => x !== p);
    } else {
      p.left = true;
      p.connected = false;
      p.ready = false;
    }
    if (reason === 'kick') room.kicked.push(p.id);

    if (alivePlayers(room).length === 0) {
      this.destroy(room);
      return;
    }
    this.sys(room, reason === 'kick' ? 'kicked' : 'left', p.nickname);
    if (wasHost) this.autoTransferHost(room);
    if (!this.maybeAbort(room)) {
      this.publish(room);
      this.patchPlayers(room);
    }
  }

  private autoTransferHost(room: RoomState): void {
    const alive = alivePlayers(room).sort((a, b) => a.joinedAt - b.joinedAt);
    const next =
      alive.find((p) => p.role === 'player' && p.connected) ??
      alive.find((p) => p.connected) ??
      alive[0];
    if (!next) return;
    room.hostId = next.id;
    this.sys(room, 'newHost', next.nickname);
  }

  private maybeAbort(room: RoomState): boolean {
    if (room.phase === 'LOBBY' || room.phase === 'GAME_OVER') return false;
    if (participants(room).length >= 2) return false;
    this.abort(room);
    return true;
  }

  private abort(room: RoomState, reason: 'aborted' | 'endedEmpty' = 'aborted'): void {
    this.clearPhaseTimers(room.code);
    room.phase = transition(room.phase, 'ABORT');
    this.resetGame(room);
    this.sys(room, reason);
    this.publish(room);
  }

  private resetGame(room: RoomState): void {
    room.players = room.players.filter((p) => !p.left);
    for (const p of room.players) {
      p.role = 'player';
      p.ready = p.connected;
    }
    room.round = 0;
    room.letter = null;
    room.usedLetters = [];
    room.answers = {};
    room.votes = {};
    room.overrides = {};
    room.totals = {};
    room.history = [];
    room.stoppedBy = null;
    room.rematchVotes = [];
    room.paused = false;
    room.phaseStartedAt = this.now();
    room.phaseEndsAt = null;
  }

  // ───────────────────────── lobby ─────────────────────────

  async updateSettings(playerId: string, patch: RoomSettingsPatch): Promise<void> {
    await this.asPlayer(playerId, (room, p) => {
      this.requireHost(room, p);
      if (room.phase !== 'LOBBY')
        throw new GameError('INVALID_PHASE', 'Solo se edita en la sala de espera');
      const defined = Object.fromEntries(
        Object.entries(patch).filter(([, v]) => v !== undefined),
      ) as RoomSettingsPatch;
      const result = applySettingsPatch(room.settings, defined);
      if (!result.success) {
        const issue = result.error.issues[0];
        throw new GameError('VALIDATION', issue?.message ?? 'Configuración inválida');
      }
      const players = alivePlayers(room).filter((x) => x.role === 'player').length;
      if (result.data.maxPlayers < players) {
        throw new GameError('VALIDATION', 'Hay más jugadores que el máximo indicado');
      }
      room.settings = result.data;
      this.publish(room);
    });
  }

  async setReady(playerId: string, ready: boolean): Promise<void> {
    await this.asPlayer(playerId, (room, p) => {
      if (room.phase !== 'LOBBY') throw new GameError('INVALID_PHASE', 'La partida ya empezó');
      if (p.role !== 'player') throw new GameError('NOT_A_PLAYER', 'Eres espectador');
      p.ready = ready;
      this.patchPlayers(room);
    });
  }

  /**
   * `game:start` sirve para iniciar (LOBBY), saltar resultados (ROUND_RESULTS) y revancha
   * inmediata (GAME_OVER: misma mesa y reglas, arranca otra partida sin pasar por la sala).
   */
  async startGame(playerId: string): Promise<void> {
    await this.asPlayer(playerId, (room, p) => {
      this.requireHost(room, p);
      switch (room.phase) {
        case 'LOBBY':
          return this.startNewGame(room);
        case 'ROUND_RESULTS':
          this.clearPhaseTimers(room.code);
          return this.advanceAfterResults(room);
        case 'GAME_OVER':
          return this.rematch(room, true);
        default:
          throw new GameError('INVALID_PHASE', 'No se puede iniciar ahora');
      }
    });
  }

  private startNewGame(room: RoomState): void {
    const ready = participants(room).filter(
      (p) => p.connected && (p.id === room.hostId || p.ready),
    );
    if (ready.length < 2) {
      throw new GameError('NOT_ENOUGH_PLAYERS', 'Se necesitan al menos 2 jugadores listos');
    }
    const readyIds = new Set(ready.map((p) => p.id));
    for (const p of participants(room)) if (!readyIds.has(p.id)) p.role = 'spectator';
    room.totals = Object.fromEntries(ready.map((p) => [p.id, 0]));
    room.usedLetters = [];
    room.history = [];
    room.round = 0;
    this.beginCountdown(room, 'START_GAME');
  }

  /**
   * El anfitrión corta la partida (p. ej. alguien quedó de espectador y quieren
   * rearmar la mesa). La ronda en curso se descarta: el podio usa solo las rondas
   * ya cerradas. Sin ninguna ronda cerrada no hay podio que mostrar: vuelve al lobby.
   */
  async endGame(playerId: string): Promise<void> {
    await this.asPlayer(playerId, (room, p) => {
      this.requireHost(room, p);
      if (room.phase === 'LOBBY' || room.phase === 'GAME_OVER') {
        throw new GameError('INVALID_PHASE', 'No hay partida en curso');
      }
      if (room.history.length === 0) {
        this.abort(room, 'endedEmpty');
        return;
      }
      this.sys(room, 'ended', p.nickname);
      this.finishGame(room, 'END_EARLY');
    });
  }

  /**
   * Cierra la pantalla final. `immediate` arranca otra partida con los mismos jugadores
   * (si quedan al menos 2 conectados); si no, vuelve a la sala de espera.
   */
  private rematch(room: RoomState, immediate: boolean): void {
    room.phase = transition(room.phase, 'REMATCH');
    this.resetGame(room);
    this.sys(room, 'rematch');
    const connected = participants(room).filter((p) => p.connected).length;
    if (immediate && connected >= 2) {
      this.startNewGame(room);
      return;
    }
    this.publish(room);
  }

  /** Pantalla final: pide o retira la revancha. Si todos los conectados la piden, arranca sola. */
  async wantRematch(playerId: string, want: boolean): Promise<void> {
    await this.asPlayer(playerId, (room, p) => {
      if (room.phase !== 'GAME_OVER') throw new GameError('INVALID_PHASE', 'La partida no terminó');
      if (p.role !== 'player') throw new GameError('NOT_A_PLAYER', 'Eres espectador');
      const votes = new Set(room.rematchVotes);
      if (want) votes.add(p.id);
      else votes.delete(p.id);
      room.rematchVotes = [...votes];
      const everyone = participants(room).filter((x) => x.connected);
      if (everyone.length >= 2 && everyone.every((x) => votes.has(x.id))) {
        this.rematch(room, true);
        return;
      }
      this.patchPlayers(room);
    });
  }

  /** Solo anfitrión: de la pantalla final a la sala de espera (para cambiar las reglas). */
  async backToLobby(playerId: string): Promise<void> {
    await this.asPlayer(playerId, (room, p) => {
      this.requireHost(room, p);
      if (room.phase !== 'GAME_OVER') throw new GameError('INVALID_PHASE', 'La partida no terminó');
      this.rematch(room, false);
    });
  }

  /**
   * Solo anfitrión, en los resultados: pausa el avance automático para seguir mirando la
   * tabla. Al reanudar vuelve a correr la cuenta atrás completa; 'Siguiente' avanza igual.
   */
  async pauseResults(playerId: string, paused: boolean): Promise<void> {
    await this.asPlayer(playerId, (room, p) => {
      this.requireHost(room, p);
      if (room.phase !== 'ROUND_RESULTS') {
        throw new GameError('INVALID_PHASE', 'Solo se pausa en los resultados');
      }
      if (room.paused === paused) return;
      if (paused) {
        this.clearPhaseTimers(room.code);
        room.paused = true;
        room.phaseEndsAt = null;
        this.publish(room);
      } else {
        this.setPhase(room, 'ROUND_RESULTS', this.timing.resultsMs);
        this.publish(room);
        this.arm(room);
      }
    });
  }

  // ───────────────────────── flujo de ronda ─────────────────────────

  private setPhase(room: RoomState, phase: RoomPhase, durationMs: number | null): void {
    const now = this.now();
    room.phase = phase;
    room.paused = false;
    room.phaseStartedAt = now;
    room.phaseEndsAt = durationMs === null ? null : now + durationMs;
  }

  private step(room: RoomState, event: RoomEvent): RoomPhase {
    try {
      return transition(room.phase, event);
    } catch (e) {
      if (e instanceof InvalidTransitionError) throw new GameError('INVALID_PHASE', e.message);
      throw e;
    }
  }

  private arm(room: RoomState): void {
    this.clearPhaseTimers(room.code);
    const end = room.phaseEndsAt;
    if (end === null) return;
    const t = this.timersFor(room.code);
    const { phase, round, code } = room;

    t.phase = setTimeout(
      () => {
        this.mutate(code, (r) => {
          if (r.phase !== phase || r.round !== round) return;
          this.onPhaseTimeout(r);
        }).catch((e: unknown) => this.logError(e, `timeout:${phase}`));
      },
      Math.max(0, end - this.now()),
    );
    t.phase.unref();

    if (TICK_PHASES.has(phase)) {
      const every = Math.max(50, 1000 / this.timing.timeScale);
      t.tick = setInterval(() => {
        const remainingMs = Math.max(0, end - this.now());
        this.emitter.toRoom(code, 'round:tick', { remainingMs, phaseEndsAt: end });
      }, every);
      t.tick.unref();
    }
  }

  private onPhaseTimeout(room: RoomState): void {
    switch (room.phase) {
      case 'COUNTDOWN':
        return this.drawPhase(room);
      case 'LETTER_DRAW':
        return this.startPlaying(room);
      case 'PLAYING':
        return this.beginValidation(room, 'TIME_UP');
      case 'STOP_GRACE':
        return this.beginValidation(room, 'GRACE_DONE');
      case 'VALIDATING':
        return this.finishValidation(room);
      case 'ROUND_RESULTS':
        return this.advanceAfterResults(room);
      default:
        return;
    }
  }

  private beginCountdown(room: RoomState, event: 'START_GAME' | 'NEXT_ROUND'): void {
    if (event === 'NEXT_ROUND') {
      let seats = room.settings.maxPlayers - participants(room).length;
      const waiting = room.players
        .filter((p) => p.role === 'spectator' && !p.left && p.connected)
        .sort((a, b) => a.joinedAt - b.joinedAt);
      for (const p of waiting) {
        if (seats <= 0) break;
        p.role = 'player';
        p.ready = true;
        seats--;
      }
    }
    if (participants(room).length < 2) {
      this.abort(room);
      return;
    }
    for (const p of participants(room)) room.totals[p.id] ??= 0;
    room.round += 1;
    room.letter = null;
    room.answers = {};
    room.votes = {};
    room.overrides = {};
    room.stoppedBy = null;
    room.phase = this.step(room, event);
    this.setPhase(room, 'COUNTDOWN', this.timing.countdownMs);
    this.sys(room, 'round', String(room.round));
    this.publish(room);
    this.arm(room);
  }

  private drawPhase(room: RoomState): void {
    const letter = drawLetter(room.settings.letters, room.usedLetters, this.rng);
    if (!letter) {
      this.abort(room);
      return;
    }
    room.phase = this.step(room, 'COUNTDOWN_DONE');
    room.letter = letter;
    room.usedLetters.push(letter);
    this.setPhase(room, 'LETTER_DRAW', this.timing.letterDrawMs);
    const pool: readonly Letter[] =
      room.settings.letters.length > 1 ? room.settings.letters : LETTERS;
    const sequence: string[] = [];
    for (let i = 0; i < 14; i++)
      sequence.push(pool[Math.floor(this.rng() * pool.length)] ?? letter);
    sequence.push(letter);
    this.emitter.toRoom(room.code, 'round:letter', { round: room.round, letter, sequence });
    this.publish(room);
    this.arm(room);
  }

  private startPlaying(room: RoomState): void {
    room.phase = this.step(room, 'LETTER_DRAWN');
    const seconds = room.settings.roundSeconds;
    this.setPhase(room, 'PLAYING', seconds === null ? null : this.sec(seconds));
    this.publish(room);
    this.arm(room);
  }

  async updateAnswers(
    playerId: string,
    round: number,
    answers: Record<string, string>,
  ): Promise<void> {
    await this.asPlayer(playerId, (room, p) => {
      if (p.role !== 'player') throw new GameError('NOT_A_PLAYER', 'Eres espectador');
      if (round !== room.round) throw new GameError('INVALID_PHASE', 'Ronda incorrecta');
      const withinTolerance =
        room.phase === 'VALIDATING' &&
        this.now() - room.phaseStartedAt <= this.timing.answerToleranceMs;
      if (room.phase !== 'PLAYING' && room.phase !== 'STOP_GRACE' && !withinTolerance) {
        throw new GameError('INVALID_PHASE', 'La ronda ya cerró');
      }
      const mine = (room.answers[playerId] ??= {});
      for (const category of room.settings.categories) {
        const value = answers[category.id];
        if (value !== undefined) mine[category.id] = sanitizeText(value).slice(0, LIMITS.answerMax);
      }
      if (room.phase !== 'VALIDATING') this.patchPlayers(room);
    });
  }

  async stop(playerId: string): Promise<void> {
    await this.asPlayer(playerId, (room, p) => {
      if (room.phase !== 'PLAYING')
        throw new GameError('INVALID_PHASE', 'No se puede decir BASTA ahora');
      if (p.role !== 'player') throw new GameError('NOT_A_PLAYER', 'Eres espectador');
      const mine = room.answers[playerId] ?? {};
      if (!room.settings.categories.every((c) => isFilled(mine[c.id]))) {
        throw new GameError('NOT_ALL_FILLED', 'Llena todas las categorías primero');
      }
      room.stoppedBy = playerId;
      room.phase = this.step(room, 'STOP_PRESSED');
      this.setPhase(room, 'STOP_GRACE', this.timing.stopGraceMs);
      this.emitter.toRoom(room.code, 'round:stopped', {
        by: playerId,
        graceEndsAt: room.phaseEndsAt ?? this.now(),
      });
      this.sys(room, 'stop', p.nickname);
      this.publish(room);
      this.arm(room);
    });
  }

  // ───────────────────────── validación ─────────────────────────

  private beginValidation(room: RoomState, event: 'TIME_UP' | 'GRACE_DONE'): void {
    room.phase = this.step(room, event);
    this.setPhase(room, 'VALIDATING', this.sec(room.settings.voteSeconds));
    this.publish(room);
    this.arm(room);
    // Las respuestas tardías (≤ tolerancia) aún entran; después se congelan las entradas.
    const t = this.timersFor(room.code);
    const { code, round } = room;
    t.lock = setTimeout(() => {
      this.mutate(code, (r) => {
        if (r.phase !== 'VALIDATING' || r.round !== round) return;
        if (buildUnits(r).some((u) => u.voteable)) {
          this.broadcastVoteState(r);
          this.finishIfAllVoted(r);
        } else {
          this.finishValidation(r);
        }
      }).catch((e: unknown) => this.logError(e, 'validation-lock'));
    }, this.timing.answerToleranceMs);
    t.lock.unref();
  }

  private lockedForVoting(room: RoomState): boolean {
    return this.now() - room.phaseStartedAt >= this.timing.answerToleranceMs;
  }

  async castVote(playerId: string, ref: VoteRef, approve: boolean): Promise<void> {
    await this.asPlayer(playerId, (room, p) => {
      if (room.phase !== 'VALIDATING')
        throw new GameError('INVALID_PHASE', 'No es momento de votar');
      if (p.role !== 'player') throw new GameError('NOT_A_PLAYER', 'Eres espectador');
      const unit = this.findUnit(room, ref);
      if (unit.members.includes(playerId))
        throw new GameError('VALIDATION', 'No puedes votar tu propia respuesta');
      (room.votes[unit.key] ??= {})[playerId] = approve;
      this.broadcastVoteState(room);
      this.finishIfAllVoted(room);
    });
  }

  async hostOverride(playerId: string, ref: VoteRef, approve: boolean): Promise<void> {
    await this.asPlayer(playerId, (room, p) => {
      this.requireHost(room, p);
      if (room.phase !== 'VALIDATING')
        throw new GameError('INVALID_PHASE', 'No es momento de votar');
      const unit = this.findUnit(room, ref);
      const eligible = participants(room)
        .filter((x) => !unit.members.includes(x.id))
        .map((x) => x.id);
      if (tallyVotes(room.votes[unit.key] ?? {}, eligible).outcome !== 'tie') {
        throw new GameError('VALIDATION', 'El anfitrión solo decide en caso de empate');
      }
      room.overrides[unit.key] = approve;
      this.broadcastVoteState(room);
    });
  }

  /** Resuelve la unidad de voto por `key` (o, en clientes anteriores, por jugador + categoría). */
  private findUnit(room: RoomState, ref: VoteRef) {
    const units = buildUnits(room);
    const unit =
      ref.key !== undefined
        ? units.find((u) => u.key === ref.key)
        : units.find(
            (u) =>
              u.categoryId === ref.categoryId &&
              ref.targetPlayerId !== undefined &&
              u.members.includes(ref.targetPlayerId),
          );
    if (!unit?.voteable) throw new GameError('VALIDATION', 'Esa respuesta no se puede votar');
    return unit;
  }

  private finishIfAllVoted(room: RoomState): void {
    if (!this.lockedForVoting(room)) return;
    const voters = participants(room).filter((p) => p.connected);
    const units = buildUnits(room).filter((u) => u.voteable);
    if (units.length === 0) return;
    const done = units.every((u) =>
      voters
        .filter((v) => !u.members.includes(v.id))
        .every((v) => room.votes[u.key]?.[v.id] !== undefined),
    );
    if (done) {
      this.clearPhaseTimers(room.code);
      this.finishValidation(room);
    }
  }

  private finishValidation(room: RoomState): void {
    const letter = room.letter;
    if (!letter) {
      this.abort(room);
      return;
    }
    const parts = participants(room);
    const verdicts: Record<string, Record<string, boolean>> = {};
    for (const u of buildUnits(room)) {
      if (!u.voteable) continue;
      const eligible = parts.filter((p) => !u.members.includes(p.id)).map((p) => p.id);
      const tally = tallyVotes(room.votes[u.key] ?? {}, eligible);
      // Las dudosas (sin vocales, estiradas, repetidas entre categorías) necesitan mayoría a favor.
      const verdict = finalizeVerdict(tally, room.overrides[u.key], u.auto.status === 'ok');
      // El veredicto de una palabra vale para todos los que la escribieron.
      for (const m of u.members) (verdicts[m] ??= {})[u.categoryId] = verdict;
    }

    const scores = scoreRound({
      letter,
      categoryIds: room.settings.categories.map((c) => c.id),
      players: parts.map((p) => ({
        playerId: p.id,
        answers: room.answers[p.id] ?? {},
        pressedStop: p.id === room.stoppedBy,
      })),
      verdicts,
      rules: room.settings.scoring,
    });
    room.totals = accumulateTotals(room.totals, scores);
    const results: RoundResults = {
      round: room.round,
      letter,
      scores,
      totals: { ...room.totals },
      stoppedBy: room.stoppedBy,
    };
    room.history.push(results);

    room.phase = this.step(room, 'VALIDATION_DONE');
    this.setPhase(room, 'ROUND_RESULTS', this.timing.resultsMs);
    this.emitter.toRoom(room.code, 'round:results', results);
    this.publish(room);
    this.arm(room);
  }

  private advanceAfterResults(room: RoomState): void {
    const next = nextAfterResults(
      room.settings.end,
      room.round,
      room.totals,
      availableLetters(room.settings.letters, room.usedLetters).length,
    );
    if (next === 'NEXT_ROUND') this.beginCountdown(room, 'NEXT_ROUND');
    else this.finishGame(room);
  }

  private finishGame(room: RoomState, event: 'FINISH' | 'END_EARLY' = 'FINISH'): void {
    this.clearPhaseTimers(room.code);
    room.phase = this.step(room, event);
    room.phaseEndsAt = null;
    room.phaseStartedAt = this.now();
    const ranking = rankPlayers(room.totals);
    room.rematchVotes = [];
    room.paused = false;
    if (room.history.length > 0) {
      room.gamesPlayed += 1;
      for (const r of ranking)
        if (r.rank === 1) room.wins[r.playerId] = (room.wins[r.playerId] ?? 0) + 1;
    }
    this.emitter.toRoom(room.code, 'game:over', { ranking, stats: computeStats(room.history) });
    this.publish(room);
    for (const r of ranking) {
      this.persistence
        .recordGame(r.playerId, { won: r.rank === 1, score: r.score })
        .catch((e: unknown) => this.logError(e, 'recordGame'));
    }
  }

  // ───────────────────────── chat, reacciones, anfitrión ─────────────────────────

  async chat(playerId: string, text: string): Promise<void> {
    await this.asPlayer(playerId, (room, p) => {
      if (room.muted.includes(playerId)) throw new GameError('MUTED', 'El anfitrión te silenció');
      const clean = room.settings.profanityFilter ? maskProfanity(text) : text;
      this.pushChat(room, {
        id: randomUUID(),
        kind: 'user',
        playerId,
        nickname: p.nickname,
        text: clean,
        at: this.now(),
      });
    });
  }

  async reaction(playerId: string, emoji: ReactionEmoji): Promise<void> {
    await this.asPlayer(playerId, (room) => {
      if (room.muted.includes(playerId)) throw new GameError('MUTED', 'El anfitrión te silenció');
      if (!REACTION_PHASES.has(room.phase)) {
        throw new GameError('INVALID_PHASE', 'Las reacciones no están disponibles ahora');
      }
      this.emitter.toRoom(room.code, 'room:reaction', { playerId, emoji });
    });
  }

  async kick(playerId: string, targetId: string): Promise<void> {
    await this.asPlayer(playerId, (room, p) => {
      this.requireHost(room, p);
      if (targetId === playerId) throw new GameError('VALIDATION', 'No puedes expulsarte');
      const target = room.players.find((x) => x.id === targetId && !x.left);
      if (!target) throw new GameError('NOT_IN_ROOM', 'Ese jugador no está en la sala');
      this.emitter.toPlayer(targetId, 'error', {
        code: 'KICKED',
        message: 'Fuiste expulsado de la sala',
      });
      this.removePlayer(room, target, 'kick');
    });
  }

  /** Solo anfitrión: silencia (o devuelve la voz a) un jugador. Sigue viendo el chat. */
  async mute(playerId: string, targetId: string, muted: boolean): Promise<void> {
    await this.asPlayer(playerId, (room, p) => {
      this.requireHost(room, p);
      if (targetId === playerId) throw new GameError('VALIDATION', 'No puedes silenciarte');
      const target = room.players.find((x) => x.id === targetId && !x.left);
      if (!target) throw new GameError('NOT_IN_ROOM', 'Ese jugador no está en la sala');
      const has = room.muted.includes(targetId);
      if (muted === has) return;
      room.muted = muted ? [...room.muted, targetId] : room.muted.filter((id) => id !== targetId);
      this.sys(room, muted ? 'muted' : 'unmuted', target.nickname);
      this.patchPlayers(room);
    });
  }

  async transferHost(playerId: string, targetId: string): Promise<void> {
    await this.asPlayer(playerId, (room, p) => {
      this.requireHost(room, p);
      const target = room.players.find((x) => x.id === targetId && !x.left);
      if (!target || !target.connected)
        throw new GameError('NOT_IN_ROOM', 'Ese jugador no está disponible');
      room.hostId = targetId;
      this.sys(room, 'newHost', target.nickname);
      this.publish(room);
    });
  }

  // ───────────────────────── consultas públicas ─────────────────────────

  async listPublic(): Promise<PublicRoomInfo[]> {
    const rooms = await this.store.list();
    return rooms
      .filter((r) => r.settings.visibility === 'public' && alivePlayers(r).length > 0)
      .map((r) => ({
        code: r.code,
        name: r.settings.name,
        players: alivePlayers(r).filter((p) => p.role === 'player').length,
        maxPlayers: r.settings.maxPlayers,
        phase: r.phase,
        hasPassword: r.settings.password !== null,
        categories: r.settings.categories.length,
        rounds: r.settings.end.mode === 'rounds' ? r.settings.end.rounds : null,
      }))
      .sort((a, b) => b.players - a.players);
  }

  async quickPlay(): Promise<string | null> {
    const rooms = await this.store.list();
    const open = rooms
      .filter(
        (r) =>
          r.settings.visibility === 'public' &&
          r.settings.password === null &&
          r.phase === 'LOBBY' &&
          alivePlayers(r).filter((p) => p.role === 'player').length < r.settings.maxPlayers,
      )
      .sort((a, b) => alivePlayers(b).length - alivePlayers(a).length);
    return open[0]?.code ?? null;
  }

  // ───────────────────────── ciclo de vida ─────────────────────────

  /** Reconstruye índices y temporizadores desde el store (p. ej. tras reiniciar con Redis). */
  async recover(): Promise<void> {
    for (const room of await this.store.list()) {
      // Salas guardadas por una versión anterior no tienen los campos nuevos.
      room.muted ??= [];
      room.rematchVotes ??= [];
      room.wins ??= {};
      room.gamesPlayed ??= 0;
      room.paused ??= false;
      room.settings.voteMode ??= 'open';
      this.codes.add(room.code);
      const now = this.now();
      for (const p of alivePlayers(room)) {
        this.index.set(p.id, room.code);
        p.connected = false;
        p.disconnectedAt ??= now;
        this.scheduleExpiry(room.code, p.id, this.timing.reconnectWindowMs);
      }
      this.arm(room);
      await this.store.save(room);
    }
  }

  async close(): Promise<void> {
    for (const [code, t] of this.timers) {
      this.clearPhaseTimers(code);
      t.disconnect.forEach((h) => clearTimeout(h));
    }
    this.timers.clear();
  }

  private newPlayer(guest: GuestProfile, role: PlayerState['role'], now: number): PlayerState {
    return {
      id: guest.guestId,
      nickname: guest.nickname,
      avatarId: guest.avatarId,
      role,
      ready: false,
      connected: true,
      disconnectedAt: null,
      joinedAt: now,
      left: false,
    };
  }

  private logError(e: unknown, where: string): void {
    this.log.error({ err: e instanceof Error ? e.message : String(e), where }, 'manager error');
  }
}
