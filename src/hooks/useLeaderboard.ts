import { useCallback, useEffect, useRef, useState } from 'react';
import { getMultiplayerLeaderboard, getSoloLeaderboard } from '../lib/statsService';
import type { LeaderboardScope } from '../types/stats';
import { withTimeout } from '../utils/withTimeout';

export const LEADERBOARD_LIMIT = 50;
const LEADERBOARD_TIMEOUT_MS = 10_000;

export type LeaderboardId = 'multiplayer' | LeaderboardScope;

export interface LeaderboardRow {
  uid: string;
  name: string;
  /** Çok oyunculuda galibiyet, tek başına en yüksek puan */
  value: number;
  /** Yalnızca çok oyunculuda */
  gamesPlayed?: number;
  totalPoints?: number;
}

export type LeaderboardState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; rows: LeaderboardRow[] };

async function fetchRows(id: LeaderboardId): Promise<LeaderboardRow[]> {
  if (id === 'multiplayer') {
    const items = await getMultiplayerLeaderboard(LEADERBOARD_LIMIT);
    return items.map(({ uid, name, wins, gamesPlayed, totalPoints }) => ({
      uid,
      name,
      value: wins,
      gamesPlayed,
      totalPoints,
    }));
  }
  const items = await getSoloLeaderboard(id, LEADERBOARD_LIMIT);
  return items.map(({ uid, name, bestScore }) => ({ uid, name, value: bestScore }));
}

/** Her liste ekran açık kaldıkça bir kez okunur; sekmeler arasında dönünce yeniden beklenmez. */
export function useLeaderboard(id: LeaderboardId): {
  leaderboard: LeaderboardState;
  retry: () => void;
} {
  const [boards, setBoards] = useState<Partial<Record<LeaderboardId, LeaderboardState>>>(
    {},
  );
  const requestedRef = useRef(new Set<LeaderboardId>());

  const load = useCallback((target: LeaderboardId) => {
    const apply = (state: LeaderboardState) =>
      setBoards((current) => ({ ...current, [target]: state }));

    requestedRef.current.add(target);
    apply({ status: 'loading' });
    withTimeout(fetchRows(target), LEADERBOARD_TIMEOUT_MS)
      .then((rows) => apply({ status: 'ready', rows }))
      .catch(() => apply({ status: 'error' }));
  }, []);

  useEffect(() => {
    if (!requestedRef.current.has(id)) {
      load(id);
    }
  }, [id, load]);

  return {
    leaderboard: boards[id] ?? { status: 'loading' },
    retry: () => load(id),
  };
}
