import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ensureSignedIn,
  subscribeAuthState,
  type AuthIdentity,
} from '../lib/authService';
import { firebaseInitError } from '../lib/firebase';
import { withTimeout } from '../utils/withTimeout';

const SIGN_IN_TIMEOUT_MS = 15_000;

/**
 * Kayıtlı oturumu bekler, yoksa anonim oturum açar.
 * Oturum sonradan düşerse kendiliğinden bir kez daha dener.
 */
export function useAuthIdentity(): {
  identity: AuthIdentity | null;
  hasFailed: boolean;
  retry: () => void;
} {
  const [identity, setIdentity] = useState<AuthIdentity | null>(null);
  const [hasFailed, setHasFailed] = useState(Boolean(firebaseInitError));
  const activeRef = useRef(false);
  const wasConnectedRef = useRef(false);

  const applyIdentity = useCallback((next: AuthIdentity) => {
    wasConnectedRef.current = true;
    // Jeton her yenilendiğinde yeni nesne gelir; aynı kullanıcıda eskisini koru
    setIdentity((previous) =>
      previous?.uid === next.uid && previous.provider === next.provider
        ? previous
        : next,
    );
    setHasFailed(false);
  }, []);

  const connect = useCallback(() => {
    if (firebaseInitError) {
      return;
    }
    setHasFailed(false);
    withTimeout(ensureSignedIn(), SIGN_IN_TIMEOUT_MS)
      .then((next) => {
        if (activeRef.current) applyIdentity(next);
      })
      .catch(() => {
        if (!activeRef.current || wasConnectedRef.current) return;
        setIdentity(null);
        setHasFailed(true);
      });
  }, [applyIdentity]);

  useEffect(() => {
    if (firebaseInitError) {
      return;
    }
    activeRef.current = true;

    const unsubscribe = subscribeAuthState((next) => {
      if (!activeRef.current) return;
      if (next) {
        applyIdentity(next);
        return;
      }
      setIdentity(null);
      if (wasConnectedRef.current) {
        wasConnectedRef.current = false;
        connect();
      }
    });

    connect();

    return () => {
      activeRef.current = false;
      unsubscribe();
    };
  }, [applyIdentity, connect]);

  return { identity, hasFailed, retry: connect };
}
