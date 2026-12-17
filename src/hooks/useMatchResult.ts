import { useCallback, useEffect, useRef, useState } from 'react';
import { recordMultiplayerMatch, recordOwnMultiplayerStats } from '../lib/statsService';
import type { RoomState } from '../types/game';
import type { AuthProviderType } from '../types/stats';
import { saveOnce } from '../utils/saveOnce';

/**
 * Maç bitince her oyuncu kendi istatistiğini, kurucu ayrıca ortak maç kaydını yazar.
 * Kurucu kayıttan önce koparsa kuruculuğu devralan oyuncu kaydı tamamlar.
 */
export function useMatchResult(params: {
  roomCode: string;
  room: RoomState | null;
  uid: string;
  authProvider: AuthProviderType;
}): {
  hasSaveFailed: boolean;
  retrySave: () => void;
  /** Süren kayıt bitince çözülür; kayıt başarısızsa da hata fırlatmaz. */
  waitForSave: () => Promise<void>;
} {
  const { roomCode, room, uid, authProvider } = params;
  const [hasSaveFailed, setHasSaveFailed] = useState(false);
  const pendingRef = useRef<Promise<void>>(Promise.resolve());
  const roomRef = useRef(room);
  roomRef.current = room;

  const finishedMatchId = room?.status === 'finished' ? (room.matchId ?? null) : null;
  const isHost = room?.hostId === uid;

  const save = useCallback(() => {
    // Kurucu odayı hemen lobiye döndürse bile yazılan değerler biten maçın değerleridir
    const finished = roomRef.current;
    const matchId = finished?.matchId;
    if (!finished || finished.status !== 'finished' || !matchId) {
      return;
    }

    const tasks: Promise<void>[] = [];
    const me = finished.players?.[uid];
    if (me) {
      tasks.push(
        saveOnce(`${matchId}:${uid}:own`, () =>
          recordOwnMultiplayerStats({
            uid,
            displayName: me.name,
            authProvider,
            matchId,
            score: me.score,
            correctCount: me.correctCount,
            wrongCount: me.wrongCount,
            isWinner: finished.winnerId === uid,
          }),
        ),
      );
    }
    if (finished.hostId === uid) {
      tasks.push(
        saveOnce(`${matchId}:${uid}:match`, () =>
          recordMultiplayerMatch({ roomCode, room: finished, hostUid: uid }),
        ),
      );
    }

    setHasSaveFailed(false);
    const pending = Promise.all(tasks).then(() => undefined);
    pendingRef.current = pending;
    pending.catch(() => {
      if (pendingRef.current === pending) {
        setHasSaveFailed(true);
      }
    });
  }, [roomCode, uid, authProvider]);

  useEffect(() => {
    if (finishedMatchId) {
      save();
    }
  }, [finishedMatchId, isHost, save]);

  const waitForSave = useCallback(() => pendingRef.current.catch(() => undefined), []);

  return { hasSaveFailed, retrySave: save, waitForSave };
}
