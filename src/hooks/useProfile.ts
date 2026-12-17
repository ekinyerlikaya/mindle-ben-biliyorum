import { useCallback, useEffect, useRef, useState } from 'react';
import type { AuthIdentity } from '../lib/authService';
import { normalizePlayerName } from '../lib/roomService';
import {
  createEmptyStats,
  ensureUserProfile,
  getUserRecord,
  renameLeaderboardEntries,
} from '../lib/statsService';
import type { AvatarId } from '../types/avatar';
import type { UserRecord } from '../types/stats';
import { withTimeout } from '../utils/withTimeout';

const PROFILE_TIMEOUT_MS = 10_000;

/**
 * 'missing' yalnızca sunucu "kayıt yok" dediğinde döner. Okuma hatası 'error' olarak kalır;
 * böylece bağlantı sorunu yaşayan oyuncuya yeni profil açtırıp eskisinin üzerine yazmayız.
 */
export type ProfileStatus = 'loading' | 'ready' | 'missing' | 'error';

export interface ProfileControls {
  status: ProfileStatus;
  record: UserRecord | null;
  reload: () => void;
  save: (params: { displayName: string; avatarId: AvatarId }) => Promise<UserRecord>;
}

export function useProfile(identity: AuthIdentity | null): ProfileControls {
  const uid = identity?.uid ?? null;
  const provider = identity?.provider ?? 'anonymous';
  const [status, setStatus] = useState<ProfileStatus>('loading');
  const [record, setRecord] = useState<UserRecord | null>(null);
  const recordRef = useRef<UserRecord | null>(null);
  const requestIdRef = useRef(0);

  const applyRecord = useCallback((next: UserRecord | null) => {
    recordRef.current = next;
    setRecord(next);
  }, []);

  const reload = useCallback(() => {
    if (!uid) {
      return;
    }
    requestIdRef.current += 1;
    const requestId = requestIdRef.current;
    if (!recordRef.current) {
      setStatus('loading');
    }

    withTimeout(getUserRecord(uid), PROFILE_TIMEOUT_MS)
      .then((next) => {
        if (requestIdRef.current !== requestId) return;
        const usable = next?.profile?.displayName ? next : null;
        applyRecord(usable);
        setStatus(usable ? 'ready' : 'missing');
      })
      .catch(() => {
        if (requestIdRef.current !== requestId) return;
        // Elde önceki kayıt varsa onu göstermeye devam et
        setStatus(recordRef.current ? 'ready' : 'error');
      });
  }, [uid, applyRecord]);

  useEffect(() => {
    applyRecord(null);
    setStatus('loading');
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [reload, applyRecord]);

  const save = useCallback(
    async (params: {
      displayName: string;
      avatarId: AvatarId;
    }): Promise<UserRecord> => {
      if (!uid) {
        throw new Error('Oturum hazır değil.');
      }
      const displayName = normalizePlayerName(params.displayName);
      await withTimeout(
        ensureUserProfile({
          uid,
          displayName,
          avatarId: params.avatarId,
          authProvider: provider,
        }),
        PROFILE_TIMEOUT_MS,
      );

      // Süren eski bir okuma yeni profilin üzerine yazmasın
      requestIdRef.current += 1;
      const previous = recordRef.current;
      if (previous && previous.profile.displayName !== displayName) {
        void renameLeaderboardEntries(uid, displayName, previous);
      }
      const now = Date.now();
      const next: UserRecord = {
        ...previous,
        stats: previous?.stats ?? createEmptyStats(),
        profile: {
          displayName,
          avatarId: params.avatarId,
          authProvider: provider,
          createdAt: previous?.profile.createdAt ?? now,
          updatedAt: now,
        },
      };
      applyRecord(next);
      setStatus('ready');
      return next;
    },
    [uid, provider, applyRecord],
  );

  return { status, record, reload, save };
}
