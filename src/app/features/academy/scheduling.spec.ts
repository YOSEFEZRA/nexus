import { describe, expect, it } from 'vitest';
import type { Flashcard } from './models';
import { dueCards, isDue, isMastered, scheduleCard, updatedEase } from './scheduling';
import { bestPercent, scoreQuiz } from './quiz';
import { NETWORK_QUIZ, seedCards } from './networks-seed';

const NOW = new Date('2026-12-20T10:00:00.000Z');

function card(overrides: Partial<Flashcard> = {}): Flashcard {
  return {
    id: 'c1',
    question: 'שאלה',
    answer: 'תשובה',
    topic: 'רשתות',
    seeded: true,
    intervalDays: 0,
    ease: 2.5,
    repetitions: 0,
    lapses: 0,
    dueAt: NOW.toISOString(),
    lastReviewedAt: null,
    ...overrides,
  };
}

describe('scheduleCard (SM-2 מפושט)', () => {
  it('ידיעה ראשונה קובעת חזרה מחר', () => {
    const next = scheduleCard(card(), 'known', NOW);
    expect(next.repetitions).toBe(1);
    expect(next.intervalDays).toBe(1);
    expect(next.dueAt).toBe('2026-12-21T10:00:00.000Z');
  });

  it('ידיעה שנייה קופצת לשישה ימים, שלישית מכפילה ב־ease', () => {
    const second = scheduleCard(card({ repetitions: 1, intervalDays: 1 }), 'known', NOW);
    expect(second.intervalDays).toBe(6);
    const third = scheduleCard(card({ repetitions: 2, intervalDays: 6 }), 'known', NOW);
    expect(third.intervalDays).toBe(16); // 6 * 2.6 (ease עלה אחרי ידיעה)
    expect(isMastered(third)).toBe(true);
  });

  it('לא יודע מאפס רצף ומחזיר לחזרה קרובה', () => {
    const next = scheduleCard(card({ repetitions: 3, intervalDays: 16 }), 'unknown', NOW);
    expect(next.repetitions).toBe(0);
    expect(next.intervalDays).toBe(0);
    expect(next.lapses).toBe(1);
    expect(isDue(next, new Date(NOW.getTime() + 11 * 60_000))).toBe(true);
    expect(isMastered(next)).toBe(false);
  });

  it('בערך מתקדם לאט', () => {
    const first = scheduleCard(card(), 'partial', NOW);
    expect(first.intervalDays).toBe(1);
    const later = scheduleCard(card({ repetitions: 2, intervalDays: 6 }), 'partial', NOW);
    expect(later.intervalDays).toBe(7); // round(6 * 1.2)
  });

  it('ease לא יורד מתחת ל־1.3', () => {
    expect(updatedEase(1.35, 'unknown')).toBe(1.3);
    expect(updatedEase(2.5, 'known')).toBe(2.6);
    expect(updatedEase(2.5, 'partial')).toBe(2.36);
  });

  it('לא משנה את הכרטיסייה המקורית', () => {
    const original = card();
    scheduleCard(original, 'known', NOW);
    expect(original.repetitions).toBe(0);
  });
});

describe('dueCards', () => {
  it('כולל מאוחרות והיום, לא מחר, ממוין מהישנה', () => {
    // תאריכים מקומיים, כדי שהבדיקה לא תהיה תלויה באזור הזמן של המכונה
    const local = (day: number, hour: number) => new Date(2026, 11, day, hour).toISOString();
    const cards = [
      card({ id: 'tomorrow', dueAt: local(21, 9) }),
      card({ id: 'today-late', dueAt: local(20, 23) }),
      card({ id: 'overdue', dueAt: local(18, 9) }),
    ];
    const now = new Date(2026, 11, 20, 12);
    expect(dueCards(cards, now).map((c) => c.id)).toEqual(['overdue', 'today-late']);
  });
});

describe('scoreQuiz', () => {
  it('סופר תשובות נכונות ומחשב אחוז', () => {
    const answers = NETWORK_QUIZ.map((q, i) => (i < 7 ? q.correctIndex : null));
    const result = scoreQuiz(NETWORK_QUIZ, answers);
    expect(result.score).toBe(7);
    expect(result.total).toBe(NETWORK_QUIZ.length);
    expect(result.percent).toBe(50);
  });

  it('מבחן ריק מחזיר אפס בלי חלוקה באפס', () => {
    expect(scoreQuiz([], [])).toEqual({ score: 0, total: 0, percent: 0 });
    expect(bestPercent([])).toBeNull();
    expect(bestPercent([40, 90, 70])).toBe(90);
  });
});

describe('תוכן seed למסלול רשתות', () => {
  it('לפחות 24 כרטיסיות ו־12 שאלות מבחן תקינות', () => {
    const cards = seedCards(NOW);
    expect(cards.length).toBeGreaterThanOrEqual(24);
    expect(NETWORK_QUIZ.length).toBeGreaterThanOrEqual(12);
    for (const q of NETWORK_QUIZ) {
      expect(q.choices.length).toBeGreaterThanOrEqual(3);
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.choices.length);
      expect(q.explanation.length).toBeGreaterThan(0);
    }
    expect(new Set(cards.map((c) => c.id)).size).toBe(cards.length);
  });
});
