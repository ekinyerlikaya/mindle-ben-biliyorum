import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { getNumericCategoryById } from '../../data/numericQuestions';
import { useThemeColor } from '../../hooks/useThemeColor';
import { useLeaveDialogBack } from '../../native/nativeBack';
import { getRemainingNumericMs } from '../../lib/gameEngine';
import {
  playBuzz,
  playCorrect,
  playTick,
  playWrong,
} from '../../lib/soundService';
import {
  NUMERIC_QUESTION_DURATION_MS,
  type NumericRoundPlayerResult,
  type RoomState,
} from '../../types/game';
import type { NumericQuestion } from '../../types/numericQuestion';
import { Avatar } from '../ui/Avatar';
import { SoundToggleButton } from '../ui/SoundToggleButton';
import { CheckIcon, LeaveIcon } from './GameIcons';
import {
  formatSignedPoints,
  GAME_PALETTES,
  getStableOrderedPlayers,
  type GamePalette,
  type StatusPanelModel,
} from './gameViewState';
import { NumericKeypad } from './NumericKeypad';
import { NumericRevealCard } from './NumericRevealCard';
import { ScoreStrip } from './ScoreStrip';
import { StatusPanel } from './StatusPanel';

const LEAVE_TOAST_DURATION_MS = 3_000;

export interface NumericGameScreenProps {
  room: RoomState;
  myUid: string;
  question: NumericQuestion;
  getServerNow: () => number;
  lockedUids: Record<string, true>;
  mySubmittedGuess: number | null;
  onSubmitGuess: (guess: number) => Promise<void>;
  onLeave?: () => Promise<void> | void;
  isLeaving?: boolean;
}

export function NumericGameScreen({
  room,
  myUid,
  question,
  getServerNow,
  lockedUids,
  mySubmittedGuess,
  onSubmitGuess,
  onLeave,
  isLeaving = false,
}: NumericGameScreenProps) {
  const q = room.currentQuestion!;
  const questionKey = `${room.matchId ?? ''}:${q.index}`;

  const [typedValue, setTypedValue] = useState('');
  const [optimisticLocked, setOptimisticLocked] = useState<{
    key: string;
    guess: number;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [leaveDialogOpen, setLeaveDialogOpen] = useState(false);
  useLeaveDialogBack({
    enabled: Boolean(onLeave),
    isLeaving,
    isOpen: leaveDialogOpen,
    onOpen: () => setLeaveDialogOpen(true),
    onDismiss: () => setLeaveDialogOpen(false),
  });
  const [leaveToasts, setLeaveToasts] = useState<Array<{ id: string; text: string }>>([]);
  const [, setTick] = useState(0);

  const submitInFlightRef = useRef(false);
  const lastTickKeyRef = useRef<string | null>(null);
  const lastRevealSoundKeyRef = useRef<string | null>(null);
  const prevConnectedRef = useRef<Record<string, boolean> | null>(null);
  const toastTimersRef = useRef<number[]>([]);

  // Yeni soruda tuş takımı girişini sıfırla
  useEffect(() => {
    setTypedValue('');
    setIsSubmitting(false);
    submitInFlightRef.current = false;
  }, [questionKey]);

  useEffect(() => {
    return () => {
      for (const timerId of toastTimersRef.current) {
        window.clearTimeout(timerId);
      }
      toastTimersRef.current = [];
    };
  }, []);

  // Ayrılan oyuncu bildirimi
  useEffect(() => {
    const players = room.players ?? {};
    const nextConnected: Record<string, boolean> = {};
    const newlyLeft: Array<{ uid: string; name: string }> = [];

    for (const [uid, player] of Object.entries(players)) {
      const isConnected = player.connected === true;
      nextConnected[uid] = isConnected;
      if (
        prevConnectedRef.current !== null &&
        uid !== myUid &&
        prevConnectedRef.current[uid] === true &&
        !isConnected
      ) {
        newlyLeft.push({ uid, name: player.name });
      }
    }
    prevConnectedRef.current = nextConnected;

    for (const leftPlayer of newlyLeft) {
      const id = `${leftPlayer.uid}-${Date.now()}-${Math.random()}`;
      setLeaveToasts((prev) => [
        ...prev.slice(-2),
        { id, text: `${leftPlayer.name} oyundan ayrıldı` },
      ]);
      const timerId = window.setTimeout(() => {
        setLeaveToasts((prev) => prev.filter((item) => item.id !== id));
        toastTimersRef.current = toastTimersRef.current.filter((t) => t !== timerId);
      }, LEAVE_TOAST_DURATION_MS);
      toastTimersRef.current.push(timerId);
    }
  }, [room.players, myUid]);

  // Çıkış onay penceresini Escape ile kapat
  useEffect(() => {
    if (!leaveDialogOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !isLeaving) {
        setLeaveDialogOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [leaveDialogOpen, isLeaving]);

  const effectiveMyLockedGuess =
    mySubmittedGuess !== null
      ? mySubmittedGuess
      : optimisticLocked?.key === questionKey
        ? optimisticLocked.guess
        : null;
  const isMyGuessLocked = effectiveMyLockedGuess !== null;

  const isReveal = q.phase === 'reveal';
  const serverNow = getServerNow();
  const remainingMs = isReveal ? 0 : getRemainingNumericMs(q, serverNow);
  const remainingDigit = Math.max(1, Math.ceil(remainingMs / 1000));
  const isTimedOut = !isReveal && remainingMs <= 0;

  // Saniye sayacı güncellemesi
  useEffect(() => {
    if (isReveal) return;
    const intervalId = window.setInterval(() => {
      setTick((n) => (n + 1) % 10_000);
    }, 100);
    return () => window.clearInterval(intervalId);
  }, [isReveal, questionKey]);

  // Son 3 saniye tik-tak sesi
  useEffect(() => {
    if (isReveal || isTimedOut) return;
    if (remainingDigit > 3 || remainingDigit < 1) return;
    const tickKey = `${questionKey}:${remainingDigit}`;
    if (lastTickKeyRef.current === tickKey) return;
    lastTickKeyRef.current = tickKey;
    playTick();
  }, [isReveal, isTimedOut, remainingDigit, questionKey]);

  const numericResults = useMemo<NumericRoundPlayerResult[]>(() => {
    const raw = q.numericResults as
      | NumericRoundPlayerResult[]
      | Record<string, NumericRoundPlayerResult>
      | undefined;
    if (!raw) return [];
    return Array.isArray(raw) ? raw : Object.values(raw);
  }, [q.numericResults]);
  const myResult = useMemo(
    () => numericResults.find((item) => item.uid === myUid),
    [numericResults, myUid],
  );

  // Reveal ses ipucu
  useEffect(() => {
    if (!isReveal) return;
    if (lastRevealSoundKeyRef.current === questionKey) return;
    lastRevealSoundKeyRef.current = questionKey;
    if (myResult && myResult.pointsDelta > 0) {
      playCorrect();
    } else {
      playWrong();
    }
  }, [isReveal, questionKey, myResult]);

  const orderedPlayers = useMemo(
    () => getStableOrderedPlayers(room, myUid),
    [room, myUid],
  );

  const connectedPlayers = orderedPlayers.filter((p) => p.connected);
  const lockedCount = connectedPlayers.filter(
    (p) => lockedUids[p.uid] || (p.uid === myUid && isMyGuessLocked),
  ).length;

  const totalQuestions = room.questionIds?.length ?? 10;
  const categoryShort = getNumericCategoryById(question.categoryId).shortName;
  const metaText = `Soru ${q.index + 1}/${totalQuestions} • ${categoryShort}`;

  let palette: GamePalette = GAME_PALETTES.amber;
  let panel: StatusPanelModel;

  if (isReveal) {
    if (myResult?.isExact) {
      palette = GAME_PALETTES.emerald;
      panel = {
        kind: 'result',
        title: 'Tam isabet!',
        subtitle: `${formatSignedPoints(myResult.pointsDelta)} puan`,
        icon: 'check-emerald',
      };
    } else if (myResult && myResult.pointsDelta > 0) {
      palette = GAME_PALETTES.emerald;
      panel = {
        kind: 'result',
        title: myResult.rank === 1 ? 'En yakın tahmin' : 'Yakın tahmin',
        subtitle: `${formatSignedPoints(myResult.pointsDelta)} puan`,
        icon: 'check-emerald',
      };
    } else {
      palette = GAME_PALETTES.charcoal;
      panel = {
        kind: 'result',
        title: myResult?.guess === null ? 'Süre doldu' : 'Tur bitti',
        subtitle: metaText,
        icon: 'clock-stone',
      };
    }
  } else if (isTimedOut) {
    palette = GAME_PALETTES.stone;
    panel = {
      kind: 'result',
      title: 'Süre bitti',
      subtitle: 'Sonuçlar açılıyor',
      icon: 'clock-stone',
    };
  } else if (isMyGuessLocked) {
    palette = GAME_PALETTES.cobalt;
    panel = {
      kind: 'timed',
      digit: remainingDigit,
      deadlineMs: q.openedAt + NUMERIC_QUESTION_DURATION_MS,
      durationMs: NUMERIC_QUESTION_DURATION_MS,
      title: 'Tahminin kilitlendi',
      subtitle: `${lockedCount}/${Math.max(1, connectedPlayers.length)} oyuncu hazır`,
      icon: 'lock',
    };
  } else {
    palette = GAME_PALETTES.amber;
    panel = {
      kind: 'timed',
      digit: remainingDigit,
      deadlineMs: q.openedAt + NUMERIC_QUESTION_DURATION_MS,
      durationMs: NUMERIC_QUESTION_DURATION_MS,
      title: 'Tahminini yaz',
      subtitle: metaText,
      icon: 'pencil',
    };
  }

  useThemeColor(palette.bg);

  const handleSubmit = useCallback(() => {
    if (submitInFlightRef.current || isMyGuessLocked || isReveal || isTimedOut) {
      return;
    }
    if (typedValue.length === 0) return;
    const parsed = Number.parseInt(typedValue, 10);
    if (!Number.isFinite(parsed)) return;

    submitInFlightRef.current = true;
    setIsSubmitting(true);
    setOptimisticLocked({ key: questionKey, guess: parsed });
    playBuzz();

    onSubmitGuess(parsed)
      .catch(() => {
        setOptimisticLocked((prev) => (prev?.key === questionKey ? null : prev));
      })
      .finally(() => {
        submitInFlightRef.current = false;
        setIsSubmitting(false);
      });
  }, [isMyGuessLocked, isReveal, isTimedOut, typedValue, questionKey, onSubmitGuess]);

  const displayedValue =
    isMyGuessLocked && effectiveMyLockedGuess !== null
      ? String(effectiveMyLockedGuess)
      : typedValue;

  return (
    <main
      className="game-viewport"
      style={{
        backgroundColor: palette.bg,
        color: palette.ink,
      }}
    >
      <div className="relative mx-auto flex h-full w-full max-w-[430px] flex-col">
        {/* Üst skor şeridi */}
        <div className="flex w-full shrink-0 items-stretch gap-1.5">
          {onLeave && (
            <button
              type="button"
              onClick={() => setLeaveDialogOpen(true)}
              disabled={isLeaving}
              aria-label="Oyundan çık"
              className="game-pressable flex w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[20px] disabled:cursor-default disabled:opacity-60"
              style={{
                backgroundColor: palette.scoreStripBg,
                color: palette.ink,
              }}
            >
              <LeaveIcon className="h-[20px] w-[20px]" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <ScoreStrip players={orderedPlayers} palette={palette} />
          </div>
          <SoundToggleButton
            className="w-[44px] rounded-[20px]"
            style={{
              backgroundColor: palette.scoreStripBg,
              color: palette.ink,
            }}
          />
        </div>

        {/* Ayrılan oyuncu bildirimleri */}
        {leaveToasts.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="pointer-events-none absolute top-[64px] right-0 left-0 z-30 flex flex-col items-center gap-1.5 px-3"
          >
            {leaveToasts.map((toast) => (
              <div
                key={toast.id}
                className="flex max-w-full items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[13px] leading-tight font-bold shadow-lg"
                style={{
                  backgroundColor: 'rgba(29, 20, 5, 0.9)',
                  color: '#FFFBF1',
                }}
              >
                <LeaveIcon className="h-[14px] w-[14px] shrink-0 opacity-85" strokeWidth={2.4} />
                <span className="truncate">{toast.text}</span>
              </div>
            ))}
          </div>
        )}

        <StatusPanel
          panel={panel}
          palette={palette}
          getServerNow={getServerNow}
        />

        {/* Tahmin fazında hangi oyuncuların tahminini kilitlediğini göster (sayı gizli) */}
        {!isReveal && (
          <div
            aria-label="Tahmin kilitleme durumu"
            className="mt-2 flex shrink-0 flex-wrap items-center gap-1.5"
          >
            {connectedPlayers.map((p) => {
              const isLocked = Boolean(
                lockedUids[p.uid] || (p.uid === myUid && isMyGuessLocked),
              );
              const playerObj = room.players?.[p.uid];
              const isDarkBg = palette.key === 'cobalt' || palette.key === 'charcoal';
              return (
                <span
                  key={p.uid}
                  className="game-surface-transition inline-flex max-w-[48%] items-center gap-1.5 rounded-full py-1 pr-2.5 pl-1.5 text-[12px] leading-none font-extrabold"
                  style={
                    isLocked
                      ? {
                          backgroundColor: isDarkBg ? '#FFFBF1' : '#1D1405',
                          color: isDarkBg ? '#1644AD' : '#FCC858',
                        }
                      : {
                          backgroundColor: palette.panelIconCircleBg,
                          color: palette.ink,
                          opacity: 0.78,
                        }
                  }
                >
                  <Avatar
                    avatarId={playerObj?.avatarId}
                    size="18px"
                    onDark={isDarkBg ? !isLocked : isLocked}
                  />
                  <span className="truncate">{p.displayName}</span>
                  {isLocked && <CheckIcon className="h-3.5 w-3.5 shrink-0" strokeWidth={3} />}
                </span>
              );
            })}
          </div>
        )}

        {/* Soru metni */}
        <div className="flex min-h-0 flex-1 items-center py-2">
          <h1 className="w-full text-left text-[20px] leading-[1.24] font-extrabold max-[374px]:text-[18px]">
            {question.question}
          </h1>
        </div>

        {/* Alt alan: tahmin fazında özel sayısal tuş takımı, reveal fazında sonuç kartı */}
        {isReveal ? (
          <NumericRevealCard
            question={question}
            palette={palette}
            multiplayerResults={numericResults}
            players={room.players}
            myUid={myUid}
          />
        ) : (
          <NumericKeypad
            value={displayedValue}
            unit={question.unit}
            disabled={isMyGuessLocked || isTimedOut || isSubmitting}
            isLocked={isMyGuessLocked}
            isSubmitting={isSubmitting}
            keyboardEnabled={!leaveDialogOpen}
            palette={palette}
            onChange={setTypedValue}
            onSubmit={handleSubmit}
          />
        )}
      </div>

      {leaveDialogOpen && onLeave && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-5"
          onClick={() => {
            if (!isLeaving) setLeaveDialogOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-numeric-dialog-title"
            className="w-full max-w-[340px] rounded-[28px] p-5 shadow-2xl"
            style={{
              backgroundColor: '#FFFBF1',
              color: '#1D1405',
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <h2
              id="leave-numeric-dialog-title"
              className="text-[21px] leading-[1.2] font-black"
            >
              Oyundan çıkmak istiyor musun?
            </h2>
            <p className="mt-2 text-[14px] leading-[1.35] font-semibold opacity-75">
              Odadan ayrılırsın, oyun diğer oyuncularla devam eder.
            </p>
            <div className="mt-5 grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={isLeaving}
                onClick={() => setLeaveDialogOpen(false)}
                className="game-pressable flex h-[48px] cursor-pointer items-center justify-center rounded-[18px] text-[16px] font-black disabled:cursor-default disabled:opacity-60"
                style={{
                  backgroundColor: 'rgba(29, 20, 5, 0.1)',
                  color: '#1D1405',
                }}
              >
                Vazgeç
              </button>
              <button
                type="button"
                disabled={isLeaving}
                aria-busy={isLeaving || undefined}
                onClick={() => {
                  void onLeave();
                }}
                className="game-pressable flex h-[48px] cursor-pointer items-center justify-center rounded-[18px] text-[16px] font-black disabled:cursor-default disabled:opacity-70"
                style={{
                  backgroundColor: '#B53927',
                  color: '#FFFFFF',
                }}
              >
                {isLeaving ? 'Çıkılıyor...' : 'Çık'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
