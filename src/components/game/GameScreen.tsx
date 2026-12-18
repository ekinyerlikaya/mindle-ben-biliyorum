import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useThemeColor } from '../../hooks/useThemeColor';
import { useLeaveDialogBack } from '../../native/nativeBack';
import {
  playBuzz,
  playCorrect,
  playGoldenStart,
  playTick,
  playWrong,
} from '../../lib/soundService';
import type { OptionIndex, RoomState } from '../../types/game';
import type { Question } from '../../types/question';
import { SoundToggleButton } from '../ui/SoundToggleButton';
import { BuzzerSlot } from './BuzzerSlot';
import { LeaveIcon } from './GameIcons';
import { deriveGameViewState } from './gameViewState';
import { OptionList } from './OptionList';
import { QuestionText } from './QuestionText';
import { ScoreStrip } from './ScoreStrip';
import { StatusPanel } from './StatusPanel';

const BUZZ_REJECT_HOLD_MS = 400;
const LEAVE_TOAST_DURATION_MS = 3_000;

export interface GameScreenProps {
  room: RoomState;
  myUid: string;
  question: Question;
  getServerNow: () => number;
  onBuzz: () => Promise<boolean> | boolean;
  onSelectOption: (optionIndex: OptionIndex) => Promise<void> | void;
  onLeave?: () => Promise<void> | void;
  isLeaving?: boolean;
  /** Yalnızca geliştirme önizlemesi için isteğe bağlı kontroller */
  previewForceBuzzPending?: boolean;
  previewPinWrongFlash?: boolean;
  previewFreezeTimerRatio?: number;
}

export function GameScreen({
  room,
  myUid,
  question,
  getServerNow,
  onBuzz,
  onSelectOption,
  onLeave,
  isLeaving = false,
  previewForceBuzzPending = false,
  previewPinWrongFlash = false,
  previewFreezeTimerRatio,
}: GameScreenProps) {
  const q = room.currentQuestion!;
  const roundKey = `${q.index}:${q.roundNumber}`;

  const [pendingBuzzKey, setPendingBuzzKey] = useState<string | null>(null);
  const [optimisticChoice, setOptimisticChoice] = useState<{
    key: string;
    option: OptionIndex;
  } | null>(null);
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

  const buzzInFlightRef = useRef(false);
  const buzzRejectTimerRef = useRef<number | null>(null);
  const optionInFlightRef = useRef(false);
  const lastTickKeyRef = useRef<string | null>(null);
  const lastOutcomeSoundRef = useRef<string | null>(null);
  const prevStatusRef = useRef(room.status);
  const prevConnectedRef = useRef<Record<string, boolean> | null>(null);
  const toastTimersRef = useRef<number[]>([]);

  const clearBuzzRejectTimer = useCallback(() => {
    if (buzzRejectTimerRef.current !== null) {
      window.clearTimeout(buzzRejectTimerRef.current);
      buzzRejectTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearBuzzRejectTimer(), [clearBuzzRejectTimer]);

  useEffect(() => {
    return () => {
      for (const timerId of toastTimersRef.current) {
        window.clearTimeout(timerId);
      }
      toastTimersRef.current = [];
    };
  }, []);

  // Bir oyuncu maç sırasında ayrıldığında kısa bildirim göster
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

    if (newlyLeft.length === 0) {
      return;
    }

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

  // Çıkış onay penceresini Escape tuşuyla kapat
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

  // Tur değiştiğinde veya aktif basış geldiğinde yerel kilit bayraklarını sıfırla
  useEffect(() => {
    clearBuzzRejectTimer();
    buzzInFlightRef.current = false;
    optionInFlightRef.current = false;
  }, [roundKey, clearBuzzRejectTimer]);

  useEffect(() => {
    if (q.activeBuzz || q.phase !== 'buzzing') {
      clearBuzzRejectTimer();
      buzzInFlightRef.current = false;
      setPendingBuzzKey(null);
    }
  }, [q.activeBuzz, q.phase, clearBuzzRejectTimer]);

  const isBuzzPending =
    previewForceBuzzPending ||
    (pendingBuzzKey === roundKey && q.phase === 'buzzing' && !q.activeBuzz);

  const optimisticOption =
    optimisticChoice?.key === roundKey ? optimisticChoice.option : undefined;

  const serverNow = getServerNow();

  const viewState = deriveGameViewState({
    room,
    myUid,
    question,
    serverNow,
    isBuzzPending,
    optimisticOption,
    pinWrongFlash: previewPinWrongFlash,
  });

  useThemeColor(viewState.palette.bg);

  // Altın Soru başlangıç vurgusu
  useEffect(() => {
    if (prevStatusRef.current !== 'golden' && room.status === 'golden') {
      playGoldenStart();
    }
    prevStatusRef.current = room.status;
  }, [room.status]);

  // Son 3 saniye tik-tak sesi
  const timedDigit =
    viewState.panel.kind === 'timed' ? viewState.panel.digit : null;
  const timedIcon =
    viewState.panel.kind === 'timed' ? viewState.panel.icon : null;

  useEffect(() => {
    if (previewFreezeTimerRatio !== undefined) return;
    if (timedDigit === null || timedDigit > 3 || timedDigit < 1) return;

    const tickKey = `${roundKey}:${timedIcon}:${timedDigit}`;
    if (lastTickKeyRef.current === tickKey) return;
    lastTickKeyRef.current = tickKey;
    playTick();
  }, [roundKey, timedDigit, timedIcon, previewFreezeTimerRatio]);

  // Doğru / yanlış / süre bitti sesleri (aynı turda çift çalmayı önler)
  useEffect(() => {
    if (previewFreezeTimerRatio !== undefined) return;

    const s = viewState.stateNumber;
    if (s === 6 || (s === 10 && q.lastResult?.isCorrect)) {
      const key = `${q.index}:correct`;
      if (lastOutcomeSoundRef.current !== key) {
        lastOutcomeSoundRef.current = key;
        playCorrect();
      }
      return;
    }

    if (s === 7 || s === 9) {
      const key = `${q.index}:${q.roundNumber}:fail`;
      if (lastOutcomeSoundRef.current !== key) {
        lastOutcomeSoundRef.current = key;
        playWrong();
      }
      return;
    }

    if (s === 10 && !q.lastResult?.isCorrect) {
      const failKey = `${q.index}:${q.roundNumber}:fail`;
      const revealFailKey = `${q.index}:reveal-fail`;
      if (
        lastOutcomeSoundRef.current !== failKey &&
        lastOutcomeSoundRef.current !== revealFailKey
      ) {
        lastOutcomeSoundRef.current = revealFailKey;
        playWrong();
      }
    }
  }, [
    viewState.stateNumber,
    q.index,
    q.roundNumber,
    q.lastResult?.isCorrect,
    previewFreezeTimerRatio,
  ]);

  // Saniye geçişleri, 0'a ulaşma (Süre bitti) ve 1,5 sn Yanlış -> Durum 8 geçişini yakala
  useEffect(() => {
    if (previewFreezeTimerRatio !== undefined && viewState.wrongFlashRemainingMs <= 0) {
      return;
    }

    const shouldTick =
      viewState.panel.kind === 'timed' || viewState.wrongFlashRemainingMs > 0;
    if (!shouldTick) {
      return;
    }

    const intervalId = window.setInterval(() => {
      setTick((n) => (n + 1) % 10_000);
    }, 100);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [
    viewState.panel.kind,
    viewState.wrongFlashRemainingMs > 0,
    roundKey,
    previewFreezeTimerRatio,
  ]);

  const handleBuzz = useCallback(() => {
    if (buzzInFlightRef.current) return;
    playBuzz();
    clearBuzzRejectTimer();
    buzzInFlightRef.current = true;
    const activeKey = roundKey;
    setPendingBuzzKey(activeKey);

    const scheduleRejectRelease = () => {
      clearBuzzRejectTimer();
      buzzRejectTimerRef.current = window.setTimeout(() => {
        buzzRejectTimerRef.current = null;
        buzzInFlightRef.current = false;
        setPendingBuzzKey((prev) => (prev === activeKey ? null : prev));
      }, BUZZ_REJECT_HOLD_MS);
    };

    Promise.resolve(onBuzz())
      .then((accepted) => {
        if (accepted) {
          buzzInFlightRef.current = false;
        } else {
          // Geç basışta odadan activeBuzz veya yeni durum gelene kadar en çok 400 ms bekle
          scheduleRejectRelease();
        }
      })
      .catch(() => {
        scheduleRejectRelease();
      });
  }, [onBuzz, roundKey, clearBuzzRejectTimer]);

  const handleSelectOption = useCallback(
    (optionIndex: OptionIndex) => {
      if (optionInFlightRef.current) return;
      optionInFlightRef.current = true;
      const activeKey = roundKey;
      setOptimisticChoice({ key: activeKey, option: optionIndex });

      Promise.resolve(onSelectOption(optionIndex))
        .catch(() => {
          setOptimisticChoice((prev) => (prev?.key === activeKey ? null : prev));
        })
        .finally(() => {
          optionInFlightRef.current = false;
        });
    },
    [onSelectOption, roundKey],
  );

  return (
    <main
      className="game-viewport"
      style={{
        backgroundColor: viewState.palette.bg,
        color: viewState.palette.ink,
      }}
    >
      <div className="relative mx-auto flex h-full w-full max-w-[430px] flex-col">
        <div className="flex w-full shrink-0 items-stretch gap-1.5">
          {onLeave && (
            <button
              type="button"
              onClick={() => setLeaveDialogOpen(true)}
              disabled={isLeaving}
              aria-label="Oyundan çık"
              className="game-pressable flex w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[20px] disabled:cursor-default disabled:opacity-60"
              style={{
                backgroundColor: viewState.palette.scoreStripBg,
                color: viewState.palette.ink,
              }}
            >
              <LeaveIcon className="h-[20px] w-[20px]" />
            </button>
          )}
          <div className="min-w-0 flex-1">
            <ScoreStrip players={viewState.players} palette={viewState.palette} />
          </div>
          <SoundToggleButton
            className="w-[44px] rounded-[20px]"
            style={{
              backgroundColor: viewState.palette.scoreStripBg,
              color: viewState.palette.ink,
            }}
          />
        </div>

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
          panel={viewState.panel}
          palette={viewState.palette}
          getServerNow={getServerNow}
          freezeTimerRatio={previewFreezeTimerRatio}
        />

        <QuestionText question={question} />

        <OptionList
          options={viewState.options}
          onSelectOption={handleSelectOption}
        />

        <BuzzerSlot state={viewState.buzzer} onBuzz={handleBuzz} />
      </div>

      {leaveDialogOpen && onLeave && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 px-5"
          onClick={() => {
            if (!isLeaving) {
              setLeaveDialogOpen(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="leave-game-dialog-title"
            className="w-full max-w-[340px] rounded-[28px] p-5 shadow-2xl"
            style={{
              backgroundColor: '#FFFBF1',
              color: '#1D1405',
            }}
            onClick={(event) => event.stopPropagation()}
          >
            <h2
              id="leave-game-dialog-title"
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
