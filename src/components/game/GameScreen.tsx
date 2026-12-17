import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useThemeColor } from '../../hooks/useThemeColor';
import type { OptionIndex, RoomState } from '../../types/game';
import type { Question } from '../../types/question';
import { BuzzerSlot } from './BuzzerSlot';
import { deriveGameViewState } from './gameViewState';
import { OptionList } from './OptionList';
import { QuestionText } from './QuestionText';
import { ScoreStrip } from './ScoreStrip';
import { StatusPanel } from './StatusPanel';

const BUZZ_REJECT_HOLD_MS = 400;

export interface GameScreenProps {
  room: RoomState;
  myUid: string;
  question: Question;
  getServerNow: () => number;
  onBuzz: () => Promise<boolean> | boolean;
  onSelectOption: (optionIndex: OptionIndex) => Promise<void> | void;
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
  const [, setTick] = useState(0);

  const buzzInFlightRef = useRef(false);
  const buzzRejectTimerRef = useRef<number | null>(null);
  const optionInFlightRef = useRef(false);

  const clearBuzzRejectTimer = useCallback(() => {
    if (buzzRejectTimerRef.current !== null) {
      window.clearTimeout(buzzRejectTimerRef.current);
      buzzRejectTimerRef.current = null;
    }
  }, []);

  useEffect(() => () => clearBuzzRejectTimer(), [clearBuzzRejectTimer]);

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
      <div className="mx-auto flex h-full w-full max-w-[430px] flex-col">
        <ScoreStrip players={viewState.players} palette={viewState.palette} />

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
    </main>
  );
}
