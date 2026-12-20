export type Rating = 'unknown' | 'partial' | 'known';

export interface Flashcard {
  id: string;
  question: string;
  answer: string;
  topic: string;
  seeded: boolean;
  /** מרווח החזרה הנוכחי בימים (0 = טרם נלמדה / נכשלה). */
  intervalDays: number;
  /** מקדם קלות בסגנון SM-2. */
  ease: number;
  repetitions: number;
  lapses: number;
  /** מועד החזרה הבאה (ISO). */
  dueAt: string;
  lastReviewedAt: string | null;
}

export interface QuizQuestion {
  id: string;
  question: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
  topic: string;
}

export interface QuizAttempt {
  id: string;
  at: string;
  score: number;
  total: number;
  percent: number;
}

export interface Concept {
  term: string;
  english: string;
  definition: string;
  example: string;
}

export interface AcademyData {
  version: 1;
  cards: Flashcard[];
  attempts: QuizAttempt[];
}
