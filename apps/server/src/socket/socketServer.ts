import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import type { z } from 'zod';
import {
  ChatSendPayload,
  GameEndPayload,
  GameLobbyPayload,
  GameRematchPayload,
  HostMutePayload,
  GameStartPayload,
  GuestIdSchema,
  HostKickPayload,
  HostTransferPayload,
  PlayerReadyPayload,
  ReactionSendPayload,
  RoomCreatePayload,
  RoomJoinPayload,
  RoomLeavePayload,
  RoomUpdateSettingsPayload,
  RoundPausePayload,
  RoundStopPayload,
  RoundUpdateAnswersPayload,
  VoteCastPayload,
  VoteHostOverridePayload,
  fail,
  ok,
  type ClientToServerEvents,
  type GuestProfile,
  type ServerToClientEvents,
  type SocketAuth,
} from '@basta/shared';
import type { Logger } from 'pino';
import { GameError } from '../errors';
import type { Emitter } from '../game/Emitter';
import type { RoomManager } from '../game/RoomManager';
import type { Persistence } from '../persistence/Persistence';
import { TokenBucket } from './rateLimit';

type IoServer = Server<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketAuth
>;
type IoSocket = Socket<
  ClientToServerEvents,
  ServerToClientEvents,
  Record<string, never>,
  SocketAuth
>;

export interface SocketLayer {
  io: IoServer;
  emitter: Emitter;
  bind(manager: RoomManager): void;
}

export function createSocketLayer(
  httpServer: HttpServer,
  opts: { origins: string[]; persistence: Persistence; logger: Logger },
): SocketLayer {
  const io: IoServer = new Server(httpServer, {
    cors: { origin: opts.origins, methods: ['GET', 'POST'] },
    maxHttpBufferSize: 100_000,
  });
  const sockets = new Map<string, IoSocket>();
  let manager: RoomManager | null = null;

  const emitter: Emitter = {
    toPlayer(playerId, event, ...args) {
      (sockets.get(playerId) as { emit: (e: string, ...a: unknown[]) => void } | undefined)?.emit(
        event,
        ...args,
      );
    },
    toRoom(code, event, ...args) {
      (io.to(code) as unknown as { emit: (e: string, ...a: unknown[]) => void }).emit(
        event,
        ...args,
      );
    },
    attach(playerId, code) {
      sockets.get(playerId)?.join(code);
    },
    detach(playerId, code) {
      void sockets.get(playerId)?.leave(code);
    },
  };

  io.use((socket, next) => {
    const parsed = GuestIdSchema.safeParse((socket.handshake.auth as Partial<SocketAuth>).guestId);
    if (!parsed.success) return next(new Error('guestId inválido'));
    socket.data.guestId = parsed.data;
    next();
  });

  io.on('connection', (socket) => {
    const guestId = socket.data.guestId;
    // Una sola conexión activa por invitado: la nueva reemplaza a la anterior.
    const previous = sockets.get(guestId);
    sockets.set(guestId, socket);
    if (previous && previous.id !== socket.id) previous.disconnect(true);

    const general = new TokenBucket(60, 20);
    const chat = new TokenBucket(5, 1);
    const reactions = new TokenBucket(6, 2);

    type Loose = { on: (e: string, cb: (...a: unknown[]) => void) => void };
    const on = <S extends z.ZodType>(
      event: keyof ClientToServerEvents,
      schema: S,
      run: (payload: z.output<S>, m: RoomManager) => Promise<unknown>,
      extra?: TokenBucket,
    ) => {
      (socket as unknown as Loose).on(event, (rawPayload, maybeAck) => {
        const ack = typeof maybeAck === 'function' ? (maybeAck as (r: unknown) => void) : () => {};
        void (async () => {
          try {
            if (!manager) throw new GameError('INTERNAL', 'Servidor iniciando');
            if (!general.take() || (extra && !extra.take())) {
              throw new GameError('RATE_LIMITED', 'Demasiadas acciones, espera un momento');
            }
            const parsed = schema.safeParse(rawPayload ?? {});
            if (!parsed.success) {
              throw new GameError(
                'VALIDATION',
                parsed.error.issues[0]?.message ?? 'Datos inválidos',
              );
            }
            ack(ok(await run(parsed.data, manager)));
          } catch (e) {
            if (e instanceof GameError) ack(fail(e.code, e.message));
            else {
              opts.logger.error(
                { err: e instanceof Error ? e.message : String(e), event },
                'handler error',
              );
              ack(fail('INTERNAL', 'Error interno'));
            }
          }
        })();
      });
    };

    const rememberProfile = (p: GuestProfile) =>
      opts.persistence
        .upsertProfile(p.guestId, { nickname: p.nickname, avatarId: p.avatarId })
        .catch((e: unknown) => opts.logger.warn({ err: String(e) }, 'profile upsert failed'));

    const asGuest = <T extends { guest: { guestId: string } }>(p: T): T => {
      if (p.guest.guestId !== guestId)
        throw new GameError('VALIDATION', 'guestId no coincide con la sesión');
      return p;
    };

    on('room:create', RoomCreatePayload, async (p, m) => {
      asGuest(p);
      void rememberProfile(p.guest);
      return { snapshot: await m.createRoom(p.guest, p.settings) };
    });
    on('room:join', RoomJoinPayload, async (p, m) => {
      asGuest(p);
      void rememberProfile(p.guest);
      return { snapshot: await m.joinRoom(p.guest, p.code, p.password) };
    });
    on('room:leave', RoomLeavePayload, (_p, m) => m.leave(guestId));
    on('room:updateSettings', RoomUpdateSettingsPayload, (p, m) =>
      m.updateSettings(guestId, p.settings),
    );
    on('player:ready', PlayerReadyPayload, (p, m) => m.setReady(guestId, p.ready));
    on('game:start', GameStartPayload, (_p, m) => m.startGame(guestId));
    on('game:end', GameEndPayload, (_p, m) => m.endGame(guestId));
    on('game:rematch', GameRematchPayload, (p, m) => m.wantRematch(guestId, p.want));
    on('game:lobby', GameLobbyPayload, (_p, m) => m.backToLobby(guestId));
    on('round:updateAnswers', RoundUpdateAnswersPayload, (p, m) =>
      m.updateAnswers(guestId, p.round, p.answers),
    );
    on('round:stop', RoundStopPayload, (_p, m) => m.stop(guestId));
    on('round:pause', RoundPausePayload, (p, m) => m.pauseResults(guestId, p.paused));
    on('vote:cast', VoteCastPayload, (p, m) =>
      m.castVote(guestId, p.targetPlayerId, p.categoryId, p.approve),
    );
    on('vote:hostOverride', VoteHostOverridePayload, (p, m) =>
      m.hostOverride(guestId, p.targetPlayerId, p.categoryId, p.approve),
    );
    on('chat:send', ChatSendPayload, (p, m) => m.chat(guestId, p.text), chat);
    on('reaction:send', ReactionSendPayload, (p, m) => m.reaction(guestId, p.emoji), reactions);
    on('host:kick', HostKickPayload, (p, m) => m.kick(guestId, p.playerId));
    on('host:transfer', HostTransferPayload, (p, m) => m.transferHost(guestId, p.playerId));
    on('host:mute', HostMutePayload, (p, m) => m.mute(guestId, p.playerId, p.muted));

    socket.on('disconnect', () => {
      // Si ya fue reemplazada por una conexión nueva, no se marca desconectado.
      if (sockets.get(guestId) !== socket) return;
      sockets.delete(guestId);
      void manager?.disconnect(guestId);
    });
  });

  return {
    io,
    emitter,
    bind(m) {
      manager = m;
    },
  };
}
