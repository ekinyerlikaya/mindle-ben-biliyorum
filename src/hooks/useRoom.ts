import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getNumericQuestionById } from '../data/numericQuestions';
import { getQuestionById, QUESTIONS } from '../data/questions';
import { getRoundStartTimestamp } from '../lib/gameEngine';
import {
  advanceNumericQuestion,
  advanceToNextQuestion,
  attachRoomPresence,
  buzzIn,
  claimHostIfDisconnected,
  extractNumericRoundGuesses,
  handleBuzzTimeout,
  markBuzzAsAnswering,
  resolveActiveBuzz,
  resolveNumericRound,
  subscribeNumericGuesses,
  subscribeRoom,
  submitAnswerOption,
  submitNumericGuess,
  type NumericGuessNode,
} from '../lib/roomService';
import {
  ANSWER_HOST_TIMEOUT_MS,
  BUZZ_HOST_TIMEOUT_MS,
  NUMERIC_HOST_TIMEOUT_MS,
  NUMERIC_REVEAL_DURATION_MS,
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
  /** Yakın Tahmin: bu turda tahminini kilitleyen oyuncuların UID haritası (sayıları içermez) */
  numericLockedUids: Record<string, true>;
  /** Yakın Tahmin: kendi kilitli tahminim (ekranda göstermek için) */
  myNumericGuess: number | null;
  submitGuess: (guess: number) => Promise<void>;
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
  const [rawNumericGuesses, setRawNumericGuesses] = useState<
    Record<string, NumericGuessNode>
  >({});

  const roomRef = useRef<RoomState | null>(null);
  const rawNumericGuessesRef = useRef<Record<string, NumericGuessNode>>({});
  const inFlightRef = useRef(false);
  const getServerNowRef = useRef(getServerNow);
  getServerNowRef.current = getServerNow;

  const isNumericMode = room?.settings.gameMode === 'numeric';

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
    if (!isNumericMode) {
      rawNumericGuessesRef.current = {};
      setRawNumericGuesses({});
      return;
    }

    const unsubscribeGuesses = subscribeNumericGuesses(roomCode, (guesses) => {
      rawNumericGuessesRef.current = guesses;
      setRawNumericGuesses(guesses);
    });

    return () => {
      unsubscribeGuesses();
    };
  }, [roomCode, isNumericMode]);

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
        if (currentRoom.settings.gameMode === 'numeric') {
          if (q.phase === 'reveal') {
            if (
              q.revealedAt !== undefined &&
              serverNow >= q.revealedAt + NUMERIC_REVEAL_DURATION_MS
            ) {
              await advanceNumericQuestion({
                roomCode,
                room: currentRoom,
                hostUid: uid,
                serverNow,
              });
            }
            return;
          }

          if (q.phase === 'guessing') {
            const roundGuesses = extractNumericRoundGuesses(
              rawNumericGuessesRef.current,
              currentRoom.matchId,
              q.index,
            );
            const connectedUids = Object.entries(currentRoom.players ?? {})
              .filter(([, player]) => player.connected === true)
              .map(([playerUid]) => playerUid);
            const allSubmitted =
              connectedUids.length > 0 &&
              connectedUids.every((playerUid) => typeof roundGuesses[playerUid] === 'number');
            const timedOut = serverNow >= q.openedAt + NUMERIC_HOST_TIMEOUT_MS;

            if (allSubmitted || timedOut) {
              const numericQuestion = getNumericQuestionById(q.questionId);
              if (numericQuestion) {
                await resolveNumericRound({
                  roomCode,
                  room: currentRoom,
                  hostUid: uid,
                  question: numericQuestion,
                  guesses: roundGuesses,
                  serverNow,
                });
              }
            }
          }
          return;
        }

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

  // Yakın Tahmin: son bağlı oyuncu tahminini gönderdiği anda 250 ms beklemeden hemen sonuçlandır
  useEffect(() => {
    if (
      !room ||
      room.settings.gameMode !== 'numeric' ||
      room.hostId !== uid ||
      room.status !== 'playing' ||
      room.currentQuestion?.phase !== 'guessing' ||
      inFlightRef.current
    ) {
      return;
    }

    const q = room.currentQuestion;
    const roundGuesses = extractNumericRoundGuesses(
      rawNumericGuesses,
      room.matchId,
      q.index,
    );
    const connectedUids = Object.entries(room.players ?? {})
      .filter(([, player]) => player.connected === true)
      .map(([playerUid]) => playerUid);
    const allSubmitted =
      connectedUids.length > 0 &&
      connectedUids.every((playerUid) => typeof roundGuesses[playerUid] === 'number');

    if (!allSubmitted) {
      return;
    }

    const numericQuestion = getNumericQuestionById(q.questionId);
    if (!numericQuestion) {
      return;
    }

    inFlightRef.current = true;
    resolveNumericRound({
      roomCode,
      room,
      hostUid: uid,
      question: numericQuestion,
      guesses: roundGuesses,
      serverNow: getServerNowRef.current(),
    })
      .catch(() => {
        // Bir sonraki 250 ms döngüsünde tekrar denenir
      })
      .finally(() => {
        inFlightRef.current = false;
      });
  }, [room, rawNumericGuesses, roomCode, uid]);

  const roundNumericGuesses = useMemo(
    () =>
      extractNumericRoundGuesses(
        rawNumericGuesses,
        room?.matchId,
        room?.currentQuestion?.index,
      ),
    [rawNumericGuesses, room?.matchId, room?.currentQuestion?.index],
  );

  const numericLockedUids = useMemo(() => {
    const locked: Record<string, true> = {};
    for (const playerUid of Object.keys(roundNumericGuesses)) {
      locked[playerUid] = true;
    }
    return locked;
  }, [roundNumericGuesses]);

  const myNumericGuess =
    typeof roundNumericGuesses[uid] === 'number' ? roundNumericGuesses[uid] : null;

  const submitGuess = useCallback(
    async (guess: number): Promise<void> => {
      const currentRoom = roomRef.current;
      const q = currentRoom?.currentQuestion;
      if (!currentRoom?.matchId || !q || q.phase !== 'guessing') {
        return;
      }
      const playerName = currentRoom.players?.[uid]?.name ?? 'Oyuncu';
      await submitNumericGuess({
        roomCode,
        uid,
        playerName,
        matchId: currentRoom.matchId,
        questionIndex: q.index,
        guess,
      });
    },
    [roomCode, uid],
  );

  return {
    room,
    isLoading,
    buzz,
    selectOption,
    numericLockedUids,
    myNumericGuess,
    submitGuess,
  };
}
