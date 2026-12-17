import type { LeaderboardScope } from '../types/stats';
import { CATEGORIES } from './categories';

/** Satırda sayıya yer kalsın diye bundan uzun kategori adlarının kısası yazılır. */
const MAX_FULL_NAME_LENGTH = 18;

/** Tek başına rekorun ayrı tutulduğu kapsamlar: karma ve beş kategori. */
export const LEADERBOARD_SCOPES: readonly { id: LeaderboardScope; label: string }[] = [
  { id: 'karma', label: 'Karma, hepsi' },
  ...CATEGORIES.map((category) => ({
    id: category.id,
    label:
      category.name.length <= MAX_FULL_NAME_LENGTH ? category.name : category.shortName,
  })),
];

export function getScopeLabel(scope: LeaderboardScope): string {
  return LEADERBOARD_SCOPES.find((item) => item.id === scope)?.label ?? scope;
}
