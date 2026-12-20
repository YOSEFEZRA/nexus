import type { QuizQuestion } from './models';

export interface QuizResult {
  score: number;
  total: number;
  percent: number;
}

/** ניקוד מבחן: answers[i] הוא אינדקס התשובה שנבחרה, או null אם לא נענתה. */
export function scoreQuiz(questions: QuizQuestion[], answers: (number | null)[]): QuizResult {
  const total = questions.length;
  const score = questions.reduce(
    (sum, q, i) => sum + (answers[i] === q.correctIndex ? 1 : 0),
    0,
  );
  return { score, total, percent: total === 0 ? 0 : Math.round((score / total) * 100) };
}

export function bestPercent(percents: number[]): number | null {
  return percents.length === 0 ? null : Math.max(...percents);
}
