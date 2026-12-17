import { useCallback, useEffect, useRef, useState } from 'react';
import { getRecentUserMatches, type StoredMatchItem } from '../lib/statsService';
import { withTimeout } from '../utils/withTimeout';

const HISTORY_LIMIT = 10;
const HISTORY_TIMEOUT_MS = 10_000;

export type MatchHistoryState =
  | { status: 'loading' }
  | { status: 'error' }
  | { status: 'ready'; matches: StoredMatchItem[] };

/** Profil ekranı açılınca oyuncunun son 10 maçını okur. */
export function useMatchHistory(uid: string): {
  history: MatchHistoryState;
  retry: () => void;
} {
  const [history, setHistory] = useState<MatchHistoryState>({ status: 'loading' });
  const requestIdRef = useRef(0);

  const load = useCallback(() => {
    requestIdRef.current += 1;
    const requestId = requestIdRef.current;
    setHistory({ status: 'loading' });

    withTimeout(getRecentUserMatches(uid, HISTORY_LIMIT), HISTORY_TIMEOUT_MS)
      .then((matches) => {
        if (requestIdRef.current === requestId) {
          setHistory({ status: 'ready', matches });
        }
      })
      .catch(() => {
        if (requestIdRef.current === requestId) {
          setHistory({ status: 'error' });
        }
      });
  }, [uid]);

  useEffect(() => {
    load();
    return () => {
      requestIdRef.current += 1;
    };
  }, [load]);

  return { history, retry: load };
}
