import type { Flashcard, Rating } from './models';

/**
 * תזמון חזרות חכמות — גרסה מפושטת של SM-2.
 *
 * דירוג המשתמש ממופה לציון איכות: לא יודע=1, בערך=3, יודע=5.
 * מקדם הקלות (ease) מתעדכן לפי נוסחת SM-2 ומוגבל מלמטה ב־1.3.
 * כישלון מאפס את הרצף ומחזיר את הכרטיסייה לחזרה עוד כ־10 דקות;
 * הצלחה מגדילה את המרווח: יום, שישה ימים, ואז כפול מקדם הקלות.
 */
const QUALITY: Record<Rating, number> = { unknown: 1, partial: 3, known: 5 };
export const MIN_EASE = 1.3;
export const DEFAULT_EASE = 2.5;
const RETRY_MINUTES = 10;

export function updatedEase(ease: number, rating: Rating): number {
  const q = QUALITY[rating];
  const next = ease + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  return Math.max(MIN_EASE, Math.round(next * 100) / 100);
}

/** מחזיר עותק מעודכן של הכרטיסייה לאחר דירוג, בלי לשנות את המקור. */
export function scheduleCard(card: Flashcard, rating: Rating, now = new Date()): Flashcard {
  const ease = updatedEase(card.ease, rating);
  const base: Flashcard = { ...card, ease, lastReviewedAt: now.toISOString() };

  if (rating === 'unknown') {
    return {
      ...base,
      repetitions: 0,
      lapses: card.lapses + 1,
      intervalDays: 0,
      dueAt: new Date(now.getTime() + RETRY_MINUTES * 60_000).toISOString(),
    };
  }

  const repetitions = card.repetitions + 1;
  let intervalDays: number;
  if (rating === 'partial') {
    // ידיעה חלקית: מתקדמים לאט, בלי לקפוץ רחוק.
    intervalDays = repetitions === 1 ? 1 : Math.max(1, Math.round(card.intervalDays * 1.2));
  } else if (repetitions === 1) {
    intervalDays = 1;
  } else if (repetitions === 2) {
    intervalDays = 6;
  } else {
    intervalDays = Math.max(1, Math.round(card.intervalDays * ease));
  }

  return {
    ...base,
    repetitions,
    intervalDays,
    dueAt: new Date(now.getTime() + intervalDays * 86_400_000).toISOString(),
  };
}

/** כרטיסייה "בשלה" (mastered) אחרי שלוש חזרות מוצלחות רצופות לפחות. */
export function isMastered(card: Flashcard): boolean {
  return card.repetitions >= 3;
}

export function isDue(card: Flashcard, now = new Date()): boolean {
  return new Date(card.dueAt).getTime() <= now.getTime();
}

/** כרטיסיות שהגיע זמנן היום (כולל מאוחרות), מהישנה ביותר. */
export function dueCards(cards: Flashcard[], now = new Date()): Flashcard[] {
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);
  return cards
    .filter((c) => new Date(c.dueAt).getTime() <= endOfToday.getTime())
    .sort((a, b) => a.dueAt.localeCompare(b.dueAt));
}
