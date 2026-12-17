import { useCallback, useEffect, useRef, useState } from 'react';
import { isFirebaseConfigured } from '../lib/firebase';
import { subscribeServerTimeOffset } from '../lib/roomService';

export interface ServerTimeControls {
  offsetMs: number;
  getServerNow: () => number;
}

/**
 * Firebase .info/serverTimeOffset aboneliğiyle her yerde Date.now() + serverTimeOffset üretir.
 */
export function useServerTime(enabled = isFirebaseConfigured): ServerTimeControls {
  const [offsetMs, setOffsetMs] = useState(0);
  const offsetRef = useRef(0);

  useEffect(() => {
    if (!enabled || !isFirebaseConfigured) {
      offsetRef.current = 0;
      setOffsetMs(0);
      return;
    }

    const unsubscribe = subscribeServerTimeOffset((nextOffset) => {
      offsetRef.current = nextOffset;
      setOffsetMs(nextOffset);
    });

    return unsubscribe;
  }, [enabled]);

  const getServerNow = useCallback(() => Date.now() + offsetRef.current, []);

  return { offsetMs, getServerNow };
}
