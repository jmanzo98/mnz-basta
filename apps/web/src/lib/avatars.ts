import { AVATAR_IDS, DEFAULT_AVATAR_ID, type AvatarId } from '@basta/shared';
import manifest from './avatars.json';

export interface AvatarOption {
  id: AvatarId;
  nombre: string;
  color: string;
  archivo: string;
  archivoTransparente?: string;
}

export const AVATARS = manifest as AvatarOption[];

/** Carpeta pública de los avatares (respeta el `base` de Vite). */
export const AVATAR_BASE_PATH = `${import.meta.env.BASE_URL}avatars/`;

const BY_ID = new Map<string, AvatarOption>(AVATARS.map((a) => [a.id, a]));

/** Avatar por id con respaldo seguro al primero (zorro) si el id no existe o viene vacío. */
export function getAvatarById(id?: string | null): AvatarOption {
  return (id ? BY_ID.get(id) : undefined) ?? (BY_ID.get(DEFAULT_AVATAR_ID) as AvatarOption);
}

export function isAvatarId(id: unknown): id is AvatarId {
  return typeof id === 'string' && (AVATAR_IDS as readonly string[]).includes(id);
}

export function randomAvatarId(): AvatarId {
  return AVATAR_IDS[Math.floor(Math.random() * AVATAR_IDS.length)] ?? DEFAULT_AVATAR_ID;
}
