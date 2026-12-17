import { useCallback, useEffect, useRef, useState } from 'react';
import { getNumericCategoryById } from '../../data/numericQuestions';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import type { SoloNumericRound } from '../../hooks/useSoloNumericGame';
import { useThemeColor } from '../../hooks/useThemeColor';
import {
  playBuzz,
  playCorrect,
  playTick,
  playWrong,
} from '../../lib/soundService';
import { NUMERIC_QUESTION_DURATION_MS } from '../../types/game';
import {
  formatSignedPoints,
  GAME_PALETTES,
  type GamePalette,
  type StatusPanelModel,
} from '../game/gameViewState';
import { NumericKeypad } from '../game/NumericKeypad';
import { NumericRevealCard } from '../game/NumericRevealCard';
import { StatusPanel } from '../game/StatusPanel';
import { SoundToggleButton } from '../ui/SoundToggleButton';

export interface SoloNumericPlayScreenProps {
  round: SoloNumericRound;
  onSubmitGuess: (guess: number) => void;
  onAdvanceNow: () => void;
  onFinishEarly: () => void;
}

const FINISH_CONFIRM_MS = 3_000;

function tierHeadline(tier: 'exact' | 'close' | 'near' | 'miss', hadGuess: boolean): string {
  switch (tier) {
    case 'exact':
      return 'Tam isabet!';
    case 'close':
      return 'Çok yakın!';
    case 'near':
      return 'Yaklaştın';
    case 'miss':
      return hadGuess ? 'Uzak kaldın' : 'Süre doldu';
  }
}

function SoloNumericStrip({
  questionNumber,
  totalQuestions,
  score,
  exactCount,
  palette,
}: {
  questionNumber: number;
  totalQuestions: number;
  score: number;
  exactCount: number;
  palette: GamePalette;
}) {
  const animatedScore = useAnimatedNumber(score, 400);

  return (
    <section
      aria-label="Oyun bilgisi"
      className="game-surface-transition flex w-full shrink-0 items-stretch gap-1 rounded-[20px] p-[4px]"
      style={{ backgroundColor: palette.scoreStripBg }}
    >
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-[16px] px-1.5 py-1.5">
        <span className="text-[13px] leading-[1.15] font-bold">Soru</span>
        <span className="tabular-nums mt-0.5 text-[21px] leading-[1.08] font-black">
          {questionNumber}/{totalQuestions}
        </span>
      </div>
      <div
        className="game-surface-transition flex min-w-0 flex-1 flex-col items-center justify-center rounded-[16px] px-1.5 py-1.5"
        style={{
          backgroundColor: palette.selfScoreBg,
          color: palette.selfScoreInk,
        }}
      >
        <span className="text-[13px] leading-[1.15] font-bold">Puan</span>
        <span className="tabular-nums mt-0.5 text-[21px] leading-[1.08] font-black">
          {animatedScore}
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col items-center justify-center rounded-[16px] px-1.5 py-1.5">
        <span className="text-[13px] leading-[1.15] font-bold">Tam isabet</span>
        <span className="tabular-nums mt-0.5 text-[21px] leading-[1.08] font-black">
          {exactCount}
        </span>
      </div>
    </section>
  );
}

function FinishButton({ onFinish }: { onFinish: () => void }) {
  const [isArmed, setIsArmed] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  const handleClick = () => {
    if (isArmed) {
      onFinish();
      return;
    }
    setIsArmed(true);
    timerRef.current = window.setTimeout(() => setIsArmed(false), FINISH_CONFIRM_MS);
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      className="game-pressable flex h-[40px] cursor-pointer items-center rounded-[14px] px-5 text-[15px] font-black"
      style={
        isArmed
          ? { backgroundColor: '#1D1405', color: '#FCC858' }
          : { backgroundColor: 'rgba(29, 20, 5, 0.09)' }
      }
    >
      <span className="ui-optical" aria-live="polite">
        {isArmed ? 'Bitirmek için tekrar dokun' : 'Oyunu bitir'}
      </span>
    </button>
  );
}

export function SoloNumericPlayScreen({
  round,
  onSubmitGuess,
  onAdvanceNow,
  onFinishEarly,
}: SoloNumericPlayScreenProps) {
  const { session, question, questionNumber, totalQuestions, deadlineMs, evaluation } =
    round;

  const [typedValue, setTypedValue] = useState('');
  const [, setTick] = useState(0);
  const lastOutcomeQuestionRef = useRef<number | null>(null);
  const lastTickKeyRef = useRef<string | null>(null);

  const isOpen = evaluation === null;

  useEffect(() => {
    setTypedValue('');
  }, [questionNumber]);

  let palette: GamePalette = GAME_PALETTES.amber;
  if (evaluation) {
    palette = evaluation.pointsDelta > 0 ? GAME_PALETTES.emerald : GAME_PALETTES.crimson;
  }
  useThemeColor(palette.bg);

  useEffect(() => {
    if (!evaluation) return;
    if (lastOutcomeQuestionRef.current === questionNumber) return;
    lastOutcomeQuestionRef.current = questionNumber;
    if (evaluation.pointsDelta > 0) {
      playCorrect();
    } else {
      playWrong();
    }
  }, [evaluation, questionNumber]);

  useEffect(() => {
    if (!isOpen) return;
    const intervalId = window.setInterval(() => setTick((n) => (n + 1) % 10_000), 100);
    return () => window.clearInterval(intervalId);
  }, [isOpen, questionNumber]);

  const remainingMs = isOpen ? Math.max(0, deadlineMs - Date.now()) : 0;
  const remainingDigit = Math.max(1, Math.ceil(remainingMs / 1000));

  useEffect(() => {
    if (!isOpen || remainingDigit > 3 || remainingDigit < 1) return;
    const tickKey = `${questionNumber}:${remainingDigit}`;
    if (lastTickKeyRef.current === tickKey) return;
    lastTickKeyRef.current = tickKey;
    playTick();
  }, [isOpen, questionNumber, remainingDigit]);

  const categoryShort = getNumericCategoryById(question.categoryId).shortName;

  const panel: StatusPanelModel = evaluation
    ? {
        kind: 'result',
        title: tierHeadline(evaluation.tier, evaluation.guess !== null),
        subtitle:
          evaluation.pointsDelta > 0
            ? `${formatSignedPoints(evaluation.pointsDelta)} puan`
            : '0 puan',
        icon: evaluation.pointsDelta > 0 ? 'check-emerald' : 'cross-crimson',
      }
    : {
        kind: 'timed',
        digit: remainingDigit,
        deadlineMs,
        durationMs: NUMERIC_QUESTION_DURATION_MS,
        title: 'Tahminini yaz',
        subtitle: `Soru ${questionNumber}/${totalQuestions} • ${categoryShort}`,
        icon: 'pencil',
      };

  const handleSubmit = useCallback(() => {
    if (!isOpen || typedValue.length === 0) return;
    const parsed = Number.parseInt(typedValue, 10);
    if (!Number.isFinite(parsed)) return;
    playBuzz();
    onSubmitGuess(parsed);
  }, [isOpen, typedValue, onSubmitGuess]);

  // Reveal sırasında Enter ile hemen sonraki soruya geç
  useEffect(() => {
    if (isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        onAdvanceNow();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onAdvanceNow]);

  return (
    <main
      className="game-viewport"
      style={{ backgroundColor: palette.bg, color: palette.ink }}
    >
      <div className="mx-auto flex h-full w-full max-w-[430px] flex-col">
        <div className="flex w-full shrink-0 items-stretch gap-1.5">
          <div className="min-w-0 flex-1">
            <SoloNumericStrip
              questionNumber={questionNumber}
              totalQuestions={totalQuestions}
              score={session.score}
              exactCount={session.exactCount}
              palette={palette}
            />
          </div>
          <SoundToggleButton
            className="w-[44px] rounded-[20px]"
            style={{
              backgroundColor: palette.scoreStripBg,
              color: palette.ink,
            }}
          />
        </div>

        <StatusPanel panel={panel} palette={palette} getServerNow={Date.now} />

        <div className="flex min-h-0 flex-1 items-center py-2">
          <h1 className="w-full text-left text-[20px] leading-[1.24] font-extrabold max-[374px]:text-[18px]">
            {question.question}
          </h1>
        </div>

        {evaluation ? (
          <>
            <NumericRevealCard
              question={question}
              palette={palette}
              soloSummary={{
                guess: evaluation.guess,
                signedDiff: evaluation.signedDiff,
                pointsDelta: evaluation.pointsDelta,
                tierLabel: tierHeadline(evaluation.tier, evaluation.guess !== null),
              }}
            />
            <button
              type="button"
              onClick={onAdvanceNow}
              className="game-pressable mt-3 flex h-[54px] w-full shrink-0 cursor-pointer items-center justify-center rounded-[22px] text-[20px] font-black"
              style={{
                backgroundColor: '#FFFBF1',
                color: palette.key === 'emerald' ? '#0E6A48' : '#962A1B',
              }}
            >
              <span className="ui-optical">
                {session.status === 'finished' ? 'Sonuçları gör' : 'Sonraki soru'}
              </span>
            </button>
          </>
        ) : (
          <>
            <NumericKeypad
              value={typedValue}
              unit={question.unit}
              disabled={!isOpen}
              isLocked={false}
              palette={palette}
              onChange={setTypedValue}
              onSubmit={handleSubmit}
            />
            <div className="mt-2 flex shrink-0 items-center justify-center">
              <FinishButton key={questionNumber} onFinish={onFinishEarly} />
            </div>
          </>
        )}
      </div>
    </main>
  );
}
