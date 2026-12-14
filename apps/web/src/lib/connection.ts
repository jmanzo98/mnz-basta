import type { Ack, JoinResult, RoomSettings } from '@basta/shared';
import { useGame } from '../store/game';
import { toast } from '../store/toasts';
import { translate } from './i18n';
import { loadProfile } from './guest';
import { emitAck, socket } from './socket';
import { sfx, vibrate } from './sound';

const SESSION_KEY = 'basta.room';

interface RoomSession {
  code: string;
  password?: string;
}

export function getSession(): RoomSession | null {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as RoomSession) : null;
  } catch {
    return null;
  }
}

function setSession(s: RoomSession | null): void {
  try {
    if (s) sessionStorage.setItem(SESSION_KEY, JSON.stringify(s));
    else sessionStorage.removeItem(SESSION_KEY);
  } catch {
    /* ignore */
  }
}

export function errorMessage(res: { code: string; message: string }): string {
  return translate(`err.${res.code}`, undefined, res.message);
}

let joining: Promise<Ack<JoinResult>> | null = null;

/** Entra (o reentra tras recarga/caída) a una sala. Idempotente mientras haya una petición en curso. */
export function joinRoom(code: string, password?: string): Promise<Ack<JoinResult>> {
  if (joining) return joining;
  const profile = loadProfile();
  joining = emitAck('room:join', { guest: profile, code, ...(password ? { password } : {}) })
    .then((res) => {
      if (res.ok) {
        setSession({ code: res.data.snapshot.code, ...(password ? { password } : {}) });
        useGame.getState().applyState(res.data.snapshot);
      }
      return res;
    })
    .finally(() => {
      joining = null;
    });
  return joining;
}

export async function createRoom(settings: RoomSettings): Promise<Ack<JoinResult>> {
  const profile = loadProfile();
  const res = await emitAck('room:create', { guest: profile, settings });
  if (res.ok) {
    setSession({
      code: res.data.snapshot.code,
      ...(settings.password ? { password: settings.password } : {}),
    });
    useGame.getState().applyState(res.data.snapshot);
  }
  return res;
}

export function leaveRoom(): void {
  if (socket.connected) void emitAck('room:leave', {});
  setSession(null);
  useGame.getState().reset();
}

let initialized = false;

/** Registra los listeners del socket una sola vez y abre la conexión. */
export function initConnection(): void {
  if (initialized) return;
  initialized = true;
  const g = () => useGame.getState();

  socket.on('connect', () => {
    g().setConnection('online');
    // Reconexión: si ya estábamos en una sala, recuperamos el lugar (sesión ligada a guestId).
    const session = getSession();
    if (session && g().snapshot) {
      void joinRoom(session.code, session.password).then((res) => {
        if (!res.ok) {
          setSession(null);
          g().reset();
          toast.error(errorMessage(res));
        }
      });
    }
  });
  socket.on('disconnect', () => g().setConnection('offline'));
  socket.on('connect_error', () => g().setConnection('offline'));
  socket.io.on('reconnect_attempt', () => g().setConnection('connecting'));

  socket.on('room:state', (s) => g().applyState(s));
  socket.on('room:patch', (p) => g().applyPatch(p));
  socket.on('round:letter', (d) => {
    g().setDraw(d);
    sfx.letter();
  });
  socket.on('round:tick', (d) => g().syncClock(d.phaseEndsAt, d.remainingMs));
  socket.on('round:stopped', (d) => {
    g().setStopped(d);
    sfx.stop();
    vibrate(200);
  });
  socket.on('vote:state', (v) => g().setVote(v));
  socket.on('round:results', (r) => {
    g().setResults(r);
    sfx.result();
  });
  socket.on('game:over', (d) => g().setGameOver(d));
  socket.on('chat:message', (m) => g().addChat(m));
  socket.on('room:reaction', (r) => g().addReaction(r.playerId, r.emoji));
  socket.on('error', (e) => {
    if (e.code === 'KICKED') {
      setSession(null);
      g().setKicked();
    }
    toast.error(errorMessage(e));
  });

  socket.connect();
}
