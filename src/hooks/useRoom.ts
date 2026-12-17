import { useCallback, useEffect, useRef, useState } from 'react';
import { getQuestionById, QUESTIONS } from '../data/questions';
import { getRoundStartTimestamp } from '../lib/gameEngine';
import {
  advanceToNextQuestion,
  attachRoomPresence,
  buzzIn,
  claimHostIfDisconnected,
  handleBuzzTimeout,
  markBuzzAsAnswering,
  resolveActiveBuzz,
  subscribeRoom,
  submitAnswerOption,
} from '../lib/roomService';
import {
  ANSWER_HOST_TIMEOUT_MS,
  BUZZ_HOST_TIMEOUT_MS,
  REVEAL_DURATION_MS,
  type OptionIndex,
  type RoomState,
} from '../types/game';

const HOST_LOOP_INTERVAL_MS = 250;

export interface UseRoomResult {
  room: RoomState | null;
  isLoading: boolean;
  buzz: () => Promise<boolean>;
  selectOption: (optionIndex: OptionIndex) => Promise<void>;
}

/**
 * Canlı oda aboneliği, presence yönetimi ve kurucu / kurucu devri döngüsü (250 ms).
 * Tek seferlik setTimeout kullanmaz; önceki asenkron çağrı bitmeden yenisini başlatmaz.
 */
export function useRoom(params: {
  roomCode: string;
  uid: string;
  getServerNow: () => number;
}): UseRoomResult {
  const { roomCode, uid, getServerNow } = params;
  const [room, setRoom] = useState<RoomState | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const roomRef = useRef<RoomState | null>(null);
  const inFlightRef = useRef(false);
  const getServerNowRef = useRef(getServerNow);
  getServerNowRef.current = getServerNow;

  useEffect(() => {
    setIsLoading(true);
    const unsubscribeRoom = subscribeRoom(roomCode, (nextRoom) => {
      roomRef.current = nextRoom;
      setRoom(nextRoom);
      setIsLoading(false);
    });

    const detachPresence = attachRoomPresence(roomCode, uid);

    return () => {
      detachPresence();
      unsubscribeRoom();
    };
  }, [roomCode, uid]);

  useEffect(() => {
    let cancelled = false;

    const tick = async () => {
      if (cancelled || inFlightRef.current) {
        return;
      }

      const currentRoom = roomRef.current;
      if (!currentRoom) {
        return;
      }

      const serverNow = getServerNowRef.current();

      // Kurucu değilsek: mevcut kurucunun bağlantısı koptuysa kuruculuğu devralmayı dene.
      if (currentRoom.hostId !== uid) {
        const hostConnected = currentRoom.players?.[currentRoom.hostId]?.connected === true;
        const meConnected = currentRoom.players?.[uid]?.connected === true;
        if (!hostConnected && meConnected) {
          inFlightRef.current = true;
          try {
            await claimHostIfDisconnected(roomCode, currentRoom, uid);
          } catch {
            // Reddedilirse hata gösterme
          } finally {
            inFlightRef.current = false;
          }
        }
        return;
      }

      // Yalnızca aktif oyunda (playing | golden) tur kontrolü yap
      if (currentRoom.status !== 'playing' && currentRoom.status !== 'golden') {
        return;
      }

      const q = currentRoom.currentQuestion;
      if (!q) {
        return;
      }

      inFlightRef.current = true;
      try {
        if (q.phase === 'reveal') {
          if (q.revealedAt !== undefined && serverNow >= q.revealedAt + REVEAL_DURATION_MS) {
            await advanceToNextQuestion({
              roomCode,
              room: currentRoom,
              hostUid: uid,
              allQuestions: QUESTIONS,
              serverNow,
            });
          }
          return;
        }

        if (q.activeBuzz) {
          const shouldResolve =
            q.activeBuzz.selectedOption !== undefined ||
            serverNow >= q.activeBuzz.buzzedAt + ANSWER_HOST_TIMEOUT_MS;

          if (shouldResolve) {
            const question = getQuestionById(q.questionId);
            if (question) {
              await resolveActiveBuzz({
                roomCode,
                room: currentRoom,
                hostUid: uid,
                question,
                serverNow,
              });
            }
            return;
          }

          if (q.phase === 'buzzing') {
            await markBuzzAsAnswering(roomCode, currentRoom, uid);
          }
          return;
        }

        if (q.phase === 'buzzing') {
          const roundStart = getRoundStartTimestamp(q);
          if (serverNow >= roundStart + BUZZ_HOST_TIMEOUT_MS) {
            await handleBuzzTimeout({
              roomCode,
              room: currentRoom,
              hostUid: uid,
              serverNow,
            });
          }
        }
      } catch {
        // Geçici ağ veya yarış durumlarında bir sonraki 250 ms döngüsünde tekrar denenir
      } finally {
        inFlightRef.current = false;
      }
    };

    const intervalId = window.setInterval(() => {
      void tick();
    }, HOST_LOOP_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(intervalId);
    };
  }, [roomCode, uid]);

  const buzz = useCallback(async (): Promise<boolean> => {
    const currentRoom = roomRef.current;
    if (!currentRoom) {
      return false;
    }
    return buzzIn({
      roomCode,
      room: currentRoom,
      uid,
      serverNow: getServerNowRef.current(),
    });
  }, [roomCode, uid]);

  const selectOption = useCallback(
    async (optionIndex: OptionIndex): Promise<void> => {
      await submitAnswerOption({
        roomCode,
        optionIndex,
      });
    },
    [roomCode],
  );

  return {
    room,
    isLoading,
    buzz,
    selectOption,
  };
}
