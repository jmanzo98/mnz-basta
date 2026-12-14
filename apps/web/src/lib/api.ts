import type { GuestProfile, PublicRoomInfo, SavedCategorySet } from '@basta/shared';
import { SERVER_URL } from './config';

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${SERVER_URL}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (!res.ok) throw new ApiError(res.status, await res.text().catch(() => ''));
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    body: string,
  ) {
    super(`HTTP ${status}${body ? `: ${body}` : ''}`);
  }
}

export const api = {
  listRooms: () => request<PublicRoomInfo[]>('/api/rooms'),
  quickRoom: () => request<{ code: string }>('/api/rooms/quick', { method: 'POST' }),
  saveProfile: (p: GuestProfile) =>
    request<unknown>(`/api/guests/${encodeURIComponent(p.guestId)}/profile`, {
      method: 'PUT',
      body: JSON.stringify(p),
    }),
  listSets: (guestId: string) =>
    request<SavedCategorySet[]>(`/api/guests/${encodeURIComponent(guestId)}/category-sets`),
  saveSet: (guestId: string, set: SavedCategorySet) =>
    request<unknown>(`/api/guests/${encodeURIComponent(guestId)}/category-sets`, {
      method: 'POST',
      body: JSON.stringify(set),
    }),
  deleteSet: (guestId: string, name: string) =>
    request<unknown>(
      `/api/guests/${encodeURIComponent(guestId)}/category-sets/${encodeURIComponent(name)}`,
      { method: 'DELETE' },
    ),
};
