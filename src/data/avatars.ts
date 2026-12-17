import type { AvatarId } from '../types/avatar';

export interface AvatarMeta {
  id: AvatarId;
  name: string;
}

export const DEFAULT_AVATAR_ID: AvatarId = 'ufuk';

export const AVATARS: readonly AvatarMeta[] = [
  { id: 'ufuk', name: 'Ufuk' },
  { id: 'tutulma', name: 'Tutulma' },
  { id: 'huzme', name: 'Huzme' },
  { id: 'dalga', name: 'Dalga' },
  { id: 'prizma', name: 'Prizma' },
  { id: 'kadran', name: 'Kadran' },
  { id: 'basamak', name: 'Basamak' },
  { id: 'kesit', name: 'Kesit' },
];

/** Veritabanından gelen değer eksik veya tanınmıyorsa varsayılan avatara döner. */
export function resolveAvatarId(value: unknown): AvatarId {
  return AVATARS.find((avatar) => avatar.id === value)?.id ?? DEFAULT_AVATAR_ID;
}

export function pickRandomAvatarId(): AvatarId {
  return AVATARS[Math.floor(Math.random() * AVATARS.length)].id;
}
