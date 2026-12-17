import rawQuestions from './bin-soru.json';
import type { Question } from '../types/question';

export const QUESTIONS: readonly Question[] = rawQuestions as Question[];

const QUESTION_BY_ID = new Map<string, Question>(
  QUESTIONS.map((question) => [question.id, question]),
);

export function getQuestionById(id: string): Question | undefined {
  return QUESTION_BY_ID.get(id);
}
