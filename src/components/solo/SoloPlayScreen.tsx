import { useEffect, useRef, useState } from 'react';
import { getCategoryById } from '../../data/categories';
import { useAnimatedNumber } from '../../hooks/useAnimatedNumber';
import type { SoloRound } from '../../hooks/useSoloGame';
import { useThemeColor } from '../../hooks/useThemeColor';
import { playCorrect, playTick, playWrong } from '../../lib/soundService';
import {
  SOLO_CORRECT_POINTS,
  SOLO_INITIAL_LIVES,
  SOLO_QUESTION_DURATION_MS,
  type OptionIndex,
} from '../../types/game';
import {
  buildOptions,
  GAME_PALETTES,
  type GamePalette,
  type StatusPanelModel,
} from '../game/gameViewState';
import { OptionList } from '../game/OptionList';
import { QuestionText } from '../game/QuestionText';
import { StatusPanel } from '../game/StatusPanel';
import { SoundToggleButton } from '../ui/SoundToggleButton';
import { useTwoStepBack } from '../../native/nativeBack';

export interface SoloPlayScreenProps {
  round: SoloRound;
  /** Bu kapsamda daha önce rekor yoksa null */
  bestScore: number | null;
  onSelectOption: (option: OptionIndex) => void;
  onFinishEarly: () => void;
  /** Yalnızca geliştirme önizlemesi için */
  previewFreezeTimerRatio?: number;
}

function describeLives(lives: number): string {
  if (lives <= 0) {
    return 'Canın bitti';
  }
  return lives === 1 ? 'Son canın kaldı' : `${lives} can kaldı`;
}

function buildPanel(round: SoloRound, remainingMs: number): StatusPanelModel {
  const { outcome, session, question, questionNumber, deadlineMs } = round;

  if (!outcome) {
    return {
      kind: 'timed',
      digit: Math.max(1, Math.ceil(remainingMs / 1000)),
      deadlineMs,
      durationMs: SOLO_QUESTION_DURATION_MS,
      title: 'Şıkkını seç',
      subtitle: `Soru ${questionNumber} • ${getCategoryById(question.category).shortName}`,
      icon: 'pencil',
    };
  }
  if (outcome.isCorrect) {
    return {
      kind: 'result',
      title: 'Doğru',
      subtitle: `+${SOLO_CORRECT_POINTS} puan`,
      icon: 'check-emerald',
    };
  }
  return {
    kind: 'result',
    title: outcome.selectedOption === undefined ? 'Süre doldu' : 'Yanlış',
    subtitle: describeLives(session.lives),
    icon: 'cross-crimson',
  };
}

function StripCell({
  label,
  palette,
  isFilled = false,
  children,
}: {
  label: string;
  palette: GamePalette;
  isFilled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div
      className="game-surface-transition flex min-w-0 flex-1 flex-col items-center justify-center rounded-[16px] px-1.5 py-1.5"
      style={
        isFilled
          ? { backgroundColor: palette.selfScoreBg, color: palette.selfScoreInk }
          : undefined
      }
    >
      <span className="text-[14px] leading-[1.15] font-bold">{label}</span>
      <span className="tabular-nums mt-0.5 flex h-[24px] items-center text-[22px] leading-[1.08] font-black">
        {children}
      </span>
    </div>
  );
}

/** Çok oyunculu ekrandaki skor şeridinin yerinde: can, puan, rekor. */
function SoloStrip({
  lives,
  score,
  bestScore,
  palette,
}: {
  lives: number;
  score: number;
  bestScore: number | null;
  palette: GamePalette;
}) {
  const animatedScore = useAnimatedNumber(score, 400);

  return (
    <section
      aria-label="Oyun bilgisi"
      className="game-surface-transition flex w-full shrink-0 items-stretch gap-1 rounded-[20px] p-[4px]"
      style={{ backgroundColor: palette.scoreStripBg }}
    >
      <StripCell label="Can" palette={palette}>
        <span role="img" aria-label={describeLives(lives)} className="flex gap-[6px]">
          {Array.from({ length: SOLO_INITIAL_LIVES }, (_, index) => (
            <span
              key={index}
              className="game-surface-transition block h-[16px] w-[16px] rounded-[5px] border-[2.5px] border-current"
              style={{
                backgroundColor: index < lives ? 'currentColor' : 'transparent',
                opacity: index < lives ? 1 : 0.45,
              }}
            />
          ))}
        </span>
      </StripCell>
      <StripCell label="Puan" palette={palette} isFilled>
        {animatedScore}
      </StripCell>
      <StripCell label="Rekor" palette={palette}>
        {bestScore === null ? '–' : Math.max(bestScore, animatedScore)}
      </StripCell>
    </section>
  );
}

/** Yanlışlıkla bitmesin diye iki kez dokunmak gerekir; ilk dokunuş 3 saniye geçerlidir. */
function FinishButton({ onFinish }: { onFinish: () => void }) {
  const { isArmed, trigger } = useTwoStepBack(onFinish);

  return (
    <button
      type="button"
      onClick={trigger}
      className="game-pressable flex h-full cursor-pointer items-center rounded-[16px] px-6 text-[17px] font-black"
      style={
        isArmed
          ? { backgroundColor: '#1D1405', color: '#FCC858' }
          : { backgroundColor: 'rgba(29, 20, 5, 0.085)' }
      }
    >
      <span className="ui-optical" aria-live="polite">
        {isArmed ? 'Bitirmek için tekrar dokun' : 'Oyunu bitir'}
      </span>
    </button>
  );
}

export function SoloPlayScreen({
  round,
  bestScore,
  onSelectOption,
  onFinishEarly,
  previewFreezeTimerRatio,
}: SoloPlayScreenProps) {
  const { session, question, outcome } = round;
  const [, setTick] = useState(0);
  const lastOutcomeQuestionRef = useRef<number | null>(null);
  const lastTickKeyRef = useRef<string | null>(null);

  const isOpen = outcome === null;
  const revealExit = useTwoStepBack(onFinishEarly, !isOpen);
  let palette = GAME_PALETTES.amber;
  if (outcome) {
    palette = outcome.isCorrect ? GAME_PALETTES.emerald : GAME_PALETTES.crimson;
  }
  useThemeColor(palette.bg);

  useEffect(() => {
    if (!outcome || previewFreezeTimerRatio !== undefined) return;
    if (lastOutcomeQuestionRef.current === round.questionNumber) return;
    lastOutcomeQuestionRef.current = round.questionNumber;
    if (outcome.isCorrect) {
      playCorrect();
    } else {
      playWrong();
    }
  }, [outcome, round.questionNumber, previewFreezeTimerRatio]);

  useEffect(() => {
    if (!isOpen || previewFreezeTimerRatio !== undefined) {
      return;
    }
    const intervalId = window.setInterval(() => setTick((n) => (n + 1) % 10_000), 100);
    return () => window.clearInterval(intervalId);
  }, [isOpen, round.questionNumber, previewFreezeTimerRatio]);

  const remainingMs =
    previewFreezeTimerRatio === undefined
      ? round.deadlineMs - Date.now()
      : SOLO_QUESTION_DURATION_MS * previewFreezeTimerRatio;

  const remainingDigit = Math.max(1, Math.ceil(remainingMs / 1000));

  useEffect(() => {
    if (!isOpen || previewFreezeTimerRatio !== undefined) return;
    if (remainingDigit > 3 || remainingDigit < 1) return;
    const tickKey = `${round.questionNumber}:${remainingDigit}`;
    if (lastTickKeyRef.current === tickKey) return;
    lastTickKeyRef.current = tickKey;
    playTick();
  }, [isOpen, round.questionNumber, remainingDigit, previewFreezeTimerRatio]);

  const options = buildOptions(question, (index) => {
    if (!outcome) {
      return { variant: 'interactive-white', interactive: true };
    }
    if (index === question.correctIndex) {
      return outcome.isCorrect
        ? { variant: 'correct' }
        : { variant: 'correct', rightBadge: 'Doğru cevap' };
    }
    if (index === outcome.selectedOption) {
      return { variant: 'wrong-mine', rightBadge: 'Senin cevabın' };
    }
    return { variant: 'recessed-outline-light' };
  });

  return (
    <main
      className="game-viewport"
      style={{ backgroundColor: palette.bg, color: palette.ink }}
    >
      <div className="mx-auto flex h-full w-full max-w-[430px] flex-col">
        <div className="flex w-full shrink-0 items-stretch gap-1.5">
          <div className="min-w-0 flex-1">
            <SoloStrip
              lives={session.lives}
              score={session.score}
              bestScore={bestScore}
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

        <StatusPanel
          panel={buildPanel(round, remainingMs)}
          palette={palette}
          getServerNow={Date.now}
          freezeTimerRatio={previewFreezeTimerRatio}
        />

        <QuestionText question={question} />

        <OptionList options={options} onSelectOption={onSelectOption} />

        {/* Sonuç gösterilirken düğme kalkar ama yeri durur; üstteki hiçbir şey kaymaz */}
        <div
          className="flex h-[48px] shrink-0 items-stretch justify-center"
          style={{ marginTop: 'var(--game-buzzer-mt)' }}
        >
          {isOpen && (
            <FinishButton key={round.questionNumber} onFinish={onFinishEarly} />
          )}
          {!isOpen && revealExit.isArmed && (
            <p
              className="flex h-full items-center rounded-[16px] px-6 text-[17px] font-black"
              style={{ backgroundColor: '#1D1405', color: '#FCC858' }}
            >
              <span className="ui-optical">Bitirmek için tekrar dokun</span>
            </p>
          )}
        </div>
      </div>
    </main>
  );
}
