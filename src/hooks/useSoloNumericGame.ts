import { useCallback, useEffect, useRef, useState } from 'react';
import {
  getNumericQuestionById,
  NUMERIC_QUESTIONS,
} from '../data/numericQuestions';
import {
  createSoloNumericSession,
  resolveSoloNumericAnswer,
  type NumericSoloEvaluation,
  type SoloNumericGameState,
} from '../lib/gameEngine';
import { NUMERIC_QUESTION_DURATION_MS } from '../types/game';
import type { NumericQuestion, NumericSoloScope } from '../types/numericQuestion';

const SOLO_NUMERIC_REVEAL_MS = 4_000;

export interface SoloNumericRound {
  session: SoloNumericGameState;
  question: NumericQuestion;
  questionNumber: number;
  totalQuestions: number;
  deadlineMs: number;
  evaluation: NumericSoloEvaluation | null;
}

function openNumericRound(session: SoloNumericGameState): SoloNumericRound {
  const question = getNumericQuestionById(session.questionIds[session.currentIndex]);
  if (!question) {
    throw new Error('Sayısal soru bulunamadı.');
  }
  return {
    session,
    question,
    questionNumber: session.currentIndex + 1,
    totalQuestions: session.questionIds.length,
    deadlineMs: Date.now() + NUMERIC_QUESTION_DURATION_MS,
    evaluation: null,
  };
}

export function useSoloNumericGame(params: {
  scope: NumericSoloScope;
  onFinish: (session: SoloNumericGameState) => void;
}): {
  round: SoloNumericRound;
  submitGuess: (guess: number) => void;
  advanceNow: () => void;
} {
  const { scope } = params;
  const [round, setRound] = useState<SoloNumericRound>(() =>
    openNumericRound(
      scope === 'karma'
        ? createSoloNumericSession(NUMERIC_QUESTIONS, true)
        : createSoloNumericSession(NUMERIC_QUESTIONS, false, [scope]),
    ),
  );

  const onFinishRef = useRef(params.onFinish);
  onFinishRef.current = params.onFinish;

  const resolve = useCallback((guess: number | null) => {
    const answeredAt = Date.now();
    setRound((current) => {
      if (current.evaluation) {
        return current;
      }
      const effectiveGuess = answeredAt < current.deadlineMs ? guess : null;
      const step = resolveSoloNumericAnswer(
        current.session,
        current.question,
        effectiveGuess,
      );
      return {
        ...current,
        session: step.nextState,
        evaluation: step.evaluation,
      };
    });
  }, []);

  const submitGuess = useCallback(
    (guess: number) => {
      resolve(guess);
    },
    [resolve],
  );

  const advanceNow = useCallback(() => {
    setRound((current) => {
      if (!current.evaluation) {
        return current;
      }
      if (current.session.status === 'finished') {
        onFinishRef.current(current.session);
        return current;
      }
      return openNumericRound(current.session);
    });
  }, []);

  // 15 sn süre dolunca otomatik sonuçlandır
  useEffect(() => {
    if (round.evaluation) return;
    const timerId = window.setTimeout(
      () => resolve(null),
      Math.max(0, round.deadlineMs - Date.now()),
    );
    return () => window.clearTimeout(timerId);
  }, [round, resolve]);

  // Reveal sonrası otomatik ilerleme (isteyen oyuncu Devam düğmesiyle hemen geçebilir)
  useEffect(() => {
    if (!round.evaluation) return;

    const advance = () => {
      if (document.visibilityState !== 'visible') {
        document.addEventListener('visibilitychange', advance, { once: true });
        return;
      }
      if (round.session.status === 'finished') {
        onFinishRef.current(round.session);
      } else {
        setRound(openNumericRound(round.session));
      }
    };

    const timerId = window.setTimeout(advance, SOLO_NUMERIC_REVEAL_MS);
    return () => {
      window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', advance);
    };
  }, [round]);

  return { round, submitGuess, advanceNow };
}
