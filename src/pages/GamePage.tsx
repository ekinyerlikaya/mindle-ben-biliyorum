import { useEffect, useRef, useState } from 'react';
import { GameScreen } from '../components/game/GameScreen';
import { NumericGameScreen } from '../components/game/NumericGameScreen';
import { LobbyScreen } from '../components/lobby/LobbyScreen';
import { ResultScreen } from '../components/result/ResultScreen';
import { MessageScreen } from '../components/ui/Controls';
import { NativeBackAction } from '../native/nativeBack';
import {
  getNumericQuestionById,
  NUMERIC_QUESTIONS,
} from '../data/numericQuestions';
import { getQuestionById, QUESTIONS } from '../data/questions';
import { useMatchResult } from '../hooks/useMatchResult';
import { useRoom } from '../hooks/useRoom';
import { useServerTime } from '../hooks/useServerTime';
import {
  kickDisconnectedPlayerFromLobby,
  leaveLobby,
  returnRoomToLobby,
  startGame,
  updateRoomSettings,
} from '../lib/roomService';
import { playMatchEnd } from '../lib/soundService';
import type { RoomState } from '../types/game';
import type { AuthProviderType } from '../types/stats';
import { TimeoutError, withTimeout } from '../utils/withTimeout';

const LEAVE_TIMEOUT_MS = 5_000;
const REOPEN_TIMEOUT_MS = 10_000;
/** Ana sayfadaki galibiyet sayısı güncel gelsin diye süren kayıt en fazla bu kadar beklenir */
const SAVE_WAIT_MS = 3_000;

export type RoomExitReason = 'left' | 'removed';

export interface GamePageProps {
  roomCode: string;
  uid: string;
  authProvider: AuthProviderType;
  onExit: (reason: RoomExitReason) => void;
}

export function GamePage({ roomCode, uid, authProvider, onExit }: GamePageProps) {
  const { getServerNow } = useServerTime(true);
  const {
    room,
    isLoading,
    buzz,
    selectOption,
    numericLockedUids,
    myNumericGuess,
    submitGuess,
  } = useRoom({
    roomCode,
    uid,
    getServerNow,
  });

  const { hasSaveFailed, retrySave, waitForSave } = useMatchResult({
    roomCode,
    room,
    uid,
    authProvider,
  });

  // Çıkarken oda veya kaydımız silinir; o kısa anda "Oda bulunamadı" görünmesin diye son hali gösterilir
  const [leavingRoom, setLeavingRoom] = useState<RoomState | null>(null);
  const leavingRef = useRef(false);
  const wasMemberRef = useRef(false);
  const prevRoomStatusRef = useRef<RoomState['status'] | null>(null);
  const onExitRef = useRef(onExit);
  onExitRef.current = onExit;

  const isMember = Boolean(room?.players?.[uid]);

  useEffect(() => {
    const nextStatus = room?.status ?? null;
    if (
      (prevRoomStatusRef.current === 'playing' ||
        prevRoomStatusRef.current === 'golden') &&
      nextStatus === 'finished'
    ) {
      playMatchEnd();
    }
    prevRoomStatusRef.current = nextStatus;
  }, [room?.status]);

  useEffect(() => {
    if (isMember) {
      wasMemberRef.current = true;
    } else if (room && wasMemberRef.current && !leavingRef.current) {
      onExitRef.current('removed');
    }
  }, [isMember, room]);

  const leave = async (): Promise<void> => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeavingRoom(room);
    await withTimeout(waitForSave(), SAVE_WAIT_MS).catch(() => undefined);
    try {
      await withTimeout(leaveLobby(roomCode, uid), LEAVE_TIMEOUT_MS);
    } catch (error) {
      // Bağlantı yoksa beklemeyi bırak: kopan oyuncuyu sunucu "Koptu" olarak işaretler
      if (!(error instanceof TimeoutError)) {
        leavingRef.current = false;
        setLeavingRoom(null);
        throw error;
      }
    }
    onExitRef.current('left');
  };

  const leaveQuietly = () => {
    leave().catch(() => onExitRef.current('left'));
  };

  const shownRoom = leavingRoom ?? room;

  if (isLoading && !shownRoom) {
    return (
      <>
        <NativeBackAction onBack={leaveQuietly} />
        <MessageScreen title="Bağlanıyor" subtitle={`Oda ${roomCode}`} />
      </>
    );
  }

  if (!shownRoom) {
    return (
      <>
        <NativeBackAction onBack={() => onExitRef.current('left')} />
        <MessageScreen
          title="Oda bulunamadı"
          subtitle={`${roomCode} kodlu oda kapanmış olabilir.`}
          actionLabel="Ana sayfa"
          onAction={() => onExitRef.current('left')}
        />
      </>
    );
  }

  if (shownRoom.status === 'lobby') {
    return (
      <LobbyScreen
        room={shownRoom}
        roomCode={roomCode}
        myUid={uid}
        isLeaving={leavingRoom !== null}
        onLeave={leave}
        onStart={() =>
          startGame({
            roomCode,
            hostUid: uid,
            room: shownRoom,
            allQuestions: QUESTIONS,
            allNumericQuestions: NUMERIC_QUESTIONS,
          })
        }
        onUpdateSettings={(settings) => updateRoomSettings(roomCode, settings)}
        onKick={(targetUid) =>
          kickDisconnectedPlayerFromLobby({
            roomCode,
            hostUid: uid,
            targetUid,
            room: shownRoom,
          })
        }
      />
    );
  }

  if (shownRoom.status === 'finished') {
    return (
      <ResultScreen
        room={shownRoom}
        myUid={uid}
        isLeaving={leavingRoom !== null}
        hasSaveFailed={hasSaveFailed}
        onRetrySave={retrySave}
        onLeave={leaveQuietly}
        onPlayAgain={async () => {
          // Maç kaydı yalnızca oda 'finished' iken yazılabilir; lobiye dönmeden önce bitmesi beklenir
          await waitForSave();
          await withTimeout(
            returnRoomToLobby(roomCode, shownRoom, uid),
            REOPEN_TIMEOUT_MS,
          );
        }}
      />
    );
  }

  const currentQuestion = shownRoom.currentQuestion;
  if (!currentQuestion) {
    return (
      <>
        <NativeBackAction onBack={leaveQuietly} />
        <MessageScreen title="Soru hazırlanıyor" subtitle={`Oda ${roomCode}`} />
      </>
    );
  }

  if (shownRoom.settings.gameMode === 'numeric') {
    const numericQuestion = getNumericQuestionById(currentQuestion.questionId);
    if (!numericQuestion) {
      return (
        <>
          <NativeBackAction onBack={leaveQuietly} />
          <MessageScreen
            title="Soru bulunamadı"
            subtitle={`Soru kimliği: ${currentQuestion.questionId}`}
            actionLabel="Ana sayfa"
            onAction={leaveQuietly}
          />
        </>
      );
    }

    return (
      <NumericGameScreen
        room={shownRoom}
        myUid={uid}
        question={numericQuestion}
        getServerNow={getServerNow}
        lockedUids={numericLockedUids}
        mySubmittedGuess={myNumericGuess}
        onSubmitGuess={submitGuess}
        onLeave={leaveQuietly}
        isLeaving={leavingRoom !== null}
      />
    );
  }

  const question = getQuestionById(currentQuestion.questionId);
  if (!question) {
    return (
      <>
        <NativeBackAction onBack={leaveQuietly} />
        <MessageScreen
          title="Soru bulunamadı"
          subtitle={`Soru kimliği: ${currentQuestion.questionId}`}
          actionLabel="Ana sayfa"
          onAction={leaveQuietly}
        />
      </>
    );
  }

  return (
    <GameScreen
      room={shownRoom}
      myUid={uid}
      question={question}
      getServerNow={getServerNow}
      onBuzz={buzz}
      onSelectOption={selectOption}
      onLeave={leaveQuietly}
      isLeaving={leavingRoom !== null}
    />
  );
}
