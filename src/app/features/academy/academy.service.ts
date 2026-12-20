import { computed, inject, Injectable, signal } from '@angular/core';
import { ProgressService } from '../../core/progress.service';
import { StorageService } from '../../core/storage.service';
import type { AcademyData, Flashcard, QuizAttempt, Rating } from './models';
import { NETWORK_CONCEPTS, NETWORK_QUIZ, seedCards } from './networks-seed';
import { dueCards, isMastered, scheduleCard } from './scheduling';
import { bestPercent, scoreQuiz } from './quiz';

const DATA_KEY = 'academy.networks.v1';

/**
 * Academy — מסלול רשתות.
 * כל הנתונים עוברים דרך StorageService (SQLite במכשיר, localStorage בדפדפן),
 * ולכן גיבוי ה־JSON מהבית כולל אותם אוטומטית.
 */
@Injectable({ providedIn: 'root' })
export class AcademyService {
  private readonly storage = inject(StorageService);
  private readonly progress = inject(ProgressService);

  private readonly data = signal<AcademyData>(this.load());

  readonly cards = computed(() => this.data().cards);
  readonly attempts = computed(() => this.data().attempts);
  readonly quizQuestions = NETWORK_QUIZ;
  readonly concepts = NETWORK_CONCEPTS;

  readonly dueToday = computed(() => dueCards(this.cards()));
  readonly masteredCount = computed(() => this.cards().filter(isMastered).length);
  readonly reviewedCount = computed(
    () => this.cards().filter((c) => c.lastReviewedAt !== null).length,
  );
  readonly bestQuizPercent = computed(() =>
    bestPercent(this.attempts().map((a) => a.percent)),
  );
  readonly lastAttempt = computed(() => this.attempts().at(-1) ?? null);
  readonly topics = computed(() => [...new Set(this.cards().map((c) => c.topic))].sort());

  private load(): AcademyData {
    const saved = this.storage.get<AcademyData | null>(DATA_KEY, null);
    if (saved && Array.isArray(saved.cards) && Array.isArray(saved.attempts)) {
      return saved;
    }
    const fresh: AcademyData = { version: 1, cards: seedCards(), attempts: [] };
    this.storage.set(DATA_KEY, fresh);
    return fresh;
  }

  private persist(next: AcademyData): void {
    this.data.set(next);
    this.storage.set(DATA_KEY, next);
  }

  rateCard(id: string, rating: Rating): void {
    const card = this.cards().find((c) => c.id === id);
    const cards = this.cards().map((c) => (c.id === id ? scheduleCard(c, rating) : c));
    this.persist({ ...this.data(), cards });
    if (card) {
      this.progress.record({
        type: 'card_review',
        module: 'academy',
        topic: card.topic,
        rating,
      });
    }
  }

  addCard(question: string, answer: string, topic: string): void {
    const card: Flashcard = {
      id: `card-${Date.now()}`,
      question,
      answer,
      topic: topic || 'כללי',
      seeded: false,
      intervalDays: 0,
      ease: 2.5,
      repetitions: 0,
      lapses: 0,
      dueAt: new Date().toISOString(),
      lastReviewedAt: null,
    };
    this.persist({ ...this.data(), cards: [...this.cards(), card] });
  }

  updateCard(id: string, question: string, answer: string, topic: string): void {
    const cards = this.cards().map((c) =>
      c.id === id ? { ...c, question, answer, topic: topic || 'כללי' } : c,
    );
    this.persist({ ...this.data(), cards });
  }

  deleteCard(id: string): void {
    this.persist({ ...this.data(), cards: this.cards().filter((c) => c.id !== id) });
  }

  /** איפוס לתוכן ההתחלתי: כרטיסיות seed חדשות, בלי כרטיסיות אישיות ובלי ניסיונות מבחן. */
  resetToSeed(): void {
    this.persist({ version: 1, cards: seedCards(), attempts: [] });
  }

  recordQuiz(answers: (number | null)[]): QuizAttempt {
    const result = scoreQuiz(this.quizQuestions, answers);
    const attempt: QuizAttempt = {
      id: `attempt-${Date.now()}`,
      at: new Date().toISOString(),
      ...result,
    };
    this.persist({ ...this.data(), attempts: [...this.attempts(), attempt] });
    this.progress.record({
      type: 'academy_quiz',
      module: 'academy',
      scorePercent: attempt.percent,
      correct: attempt.score,
      total: attempt.total,
      at: attempt.at,
    });
    return attempt;
  }
}
