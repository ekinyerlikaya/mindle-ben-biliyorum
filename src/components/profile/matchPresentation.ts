import { getCategoryById } from '../../data/categories';
import type { StoredMatchItem } from '../../lib/statsService';
import type { CategoryId } from '../../types/question';

export interface MatchRowModel {
  id: string;
  kind: 'multiplayer' | 'solo';
  rank: number;
  isWin: boolean;
  title: string;
  subtitle: string;
  score: string;
  date: string;
}

const DAY_MS = 86_400_000;

export function formatSignedNumber(value: number): string {
  return value < 0 ? `−${Math.abs(value)}` : String(value);
}

/** "Karma", tek kategoride kısa adı, birden fazlasında "2 kategori". */
export function describeCategories(
  karmaMode: boolean,
  categories: readonly CategoryId[] | undefined,
): string {
  if (karmaMode || !categories || categories.length === 0) {
    return 'Karma';
  }
  if (categories.length === 1) {
    return getCategoryById(categories[0]).shortName;
  }
  return `${categories.length} kategori`;
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function formatMatchDate(timestamp: number, now = new Date()): string {
  const date = new Date(timestamp);
  const dayDiff = Math.round((startOfDay(now) - startOfDay(date)) / DAY_MS);
  if (dayDiff <= 0) {
    return 'Bugün';
  }
  if (dayDiff === 1) {
    return 'Dün';
  }
  const isSameYear = date.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat(
    'tr-TR',
    isSameYear
      ? { day: 'numeric', month: 'long' }
      : { day: 'numeric', month: 'short', year: 'numeric' },
  ).format(date);
}

export function buildMatchRow(
  match: StoredMatchItem,
  uid: string,
): MatchRowModel | null {
  const mine = match.players?.[uid];
  if (!mine) {
    return null;
  }

  const base = {
    id: match.id,
    rank: mine.rank,
    score: formatSignedNumber(mine.score),
    date: formatMatchDate(match.finishedAt),
  };

  if (match.mode === 'solo') {
    return {
      ...base,
      kind: 'solo',
      isWin: false,
      title: match.gameMode === 'numeric' ? 'Yakın Tahmin' : 'Tek başına',
      subtitle:
        match.gameMode === 'numeric'
          ? 'Tek başına'
          : describeCategories(match.karmaMode, match.categories),
    };
  }

  const isWin = match.winnerId === uid;
  const rivals = Object.entries(match.players)
    .filter(([playerUid]) => playerUid !== uid)
    .sort((a, b) => a[1].rank - b[1].rank)
    .map(([, player]) => player.name)
    .join(', ');

  let subtitle = rivals;
  if (match.gameMode === 'numeric') {
    subtitle = rivals ? `Yakın Tahmin • ${rivals}` : 'Yakın Tahmin';
  } else if (match.hadGoldenQuestion) {
    subtitle = `Altın Soru • ${rivals}`;
  }

  return {
    ...base,
    kind: 'multiplayer',
    isWin,
    title: isWin ? 'Kazandın' : `${mine.rank}. oldun`,
    subtitle,
  };
}
