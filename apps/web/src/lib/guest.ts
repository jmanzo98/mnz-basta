import type { GuestProfile } from '@basta/shared';
import { isAvatarId, randomAvatarId } from './avatars';

const KEY = 'basta.profile';

function rand(n: number): number {
  return Math.floor(Math.random() * n);
}

function newGuestId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `g-${Date.now().toString(36)}-${rand(1e9).toString(36)}`;
}

export function loadProfile(): GuestProfile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<GuestProfile>;
      if (p.guestId) {
        // Perfiles antiguos (formas geométricas) o ids inválidos reciben un avatar nuevo.
        const avatarId = isAvatarId(p.avatarId) ? p.avatarId : randomAvatarId();
        const profile: GuestProfile = { guestId: p.guestId, nickname: p.nickname ?? '', avatarId };
        if (avatarId !== p.avatarId) saveProfileLocal(profile);
        return profile;
      }
    }
  } catch {
    /* perfil corrupto: se regenera */
  }
  const fresh: GuestProfile = { guestId: newGuestId(), nickname: '', avatarId: randomAvatarId() };
  saveProfileLocal(fresh);
  return fresh;
}

export function saveProfileLocal(profile: GuestProfile): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(profile));
  } catch {
    /* almacenamiento no disponible */
  }
}

export function getGuestId(): string {
  return loadProfile().guestId;
}
