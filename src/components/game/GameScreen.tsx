import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useThemeColor } from '../../hooks/useThemeColor';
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
  const lastTickKeyRef = useRef<string | null>(null);
  const lastOutcomeSoundRef = useRef<string | null>(null);
  const prevStatusRef = useRef(room.status);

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
      <div className="mx-auto flex h-full w-full max-w-[430px] flex-col">
        <div className="flex w-full shrink-0 items-stretch gap-1.5">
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
