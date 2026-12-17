import { useCallback, useEffect, useRef, useState } from 'react';
import { getQuestionById, QUESTIONS } from '../data/questions';
import {
  createSoloSession,
  resolveSoloAnswer,
  type SoloGameState,
} from '../lib/gameEngine';
import { SOLO_QUESTION_DURATION_MS, type OptionIndex } from '../types/game';
import type { CategoryId, Question } from '../types/question';

const CORRECT_REVEAL_MS = 1_300;
/** Yanlışta doğru cevabı okumaya yetecek kadar uzun */
const WRONG_REVEAL_MS = 2_600;

export interface SoloOutcome {
  isCorrect: boolean;
  /** Süre dolduysa tanımsız kalır */
  selectedOption?: OptionIndex;
}

export interface SoloRound {
  /** Cevap verildiyse puan ve can bu cevabı da içerir */
  session: SoloGameState;
  question: Question;
  questionNumber: number;
  deadlineMs: number;
  outcome: SoloOutcome | null;
}

function openRound(session: SoloGameState): SoloRound {
  const question = getQuestionById(session.questionIds[session.currentIndex]);
  if (!question) {
    throw new Error('Soru bulunamadı.');
  }
  return {
    session,
    question,
    questionNumber: session.currentIndex + 1,
    deadlineMs: Date.now() + SOLO_QUESTION_DURATION_MS,
    outcome: null,
  };
}

/**
 * Tek kişilik oyun akışı: 15 saniyelik soru, kısa sonuç gösterimi, sonraki soru.
 * Kurallar (can, puan, bitiş) gameEngine'dedir; burada yalnızca zaman yönetilir.
 */
export function useSoloGame(params: {
  scope: 'karma' | CategoryId;
  onFinish: (session: SoloGameState) => void;
}): {
  round: SoloRound;
  selectOption: (option: OptionIndex) => void;
} {
  const { scope } = params;
  const [round, setRound] = useState<SoloRound>(() =>
    openRound(
      scope === 'karma'
        ? createSoloSession(QUESTIONS, true)
        : createSoloSession(QUESTIONS, false, [scope]),
    ),
  );
  const onFinishRef = useRef(params.onFinish);
  onFinishRef.current = params.onFinish;

  const resolve = useCallback((option: OptionIndex | undefined) => {
    const answeredAt = Date.now();
    setRound((current) => {
      if (current.outcome) {
        return current;
      }
      // Son anda gelen dokunuş süre bittikten sonraysa cevap sayılmaz
      const selectedOption = answeredAt < current.deadlineMs ? option : undefined;
      const step = resolveSoloAnswer(current.session, current.question, selectedOption);
      return {
        ...current,
        session: step.nextState,
        outcome: { isCorrect: step.isCorrect, selectedOption },
      };
    });
  }, []);

  useEffect(() => {
    if (round.outcome) {
      return;
    }
    const timerId = window.setTimeout(
      () => resolve(undefined),
      Math.max(0, round.deadlineMs - Date.now()),
    );
    return () => window.clearTimeout(timerId);
  }, [round, resolve]);

  useEffect(() => {
    if (!round.outcome) {
      return;
    }

    const advance = () => {
      // Telefon kilitliyken veya başka uygulamadayken yeni soru açılıp can yakmasın
      if (document.visibilityState !== 'visible') {
        document.addEventListener('visibilitychange', advance, { once: true });
        return;
      }
      if (round.session.status === 'finished') {
        onFinishRef.current(round.session);
      } else {
        setRound(openRound(round.session));
      }
    };

    const timerId = window.setTimeout(
      advance,
      round.outcome.isCorrect ? CORRECT_REVEAL_MS : WRONG_REVEAL_MS,
    );
    return () => {
      window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', advance);
    };
  }, [round]);

  return { round, selectOption: resolve };
}
