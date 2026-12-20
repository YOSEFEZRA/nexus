/**
 * מודל אירועי התקדמות (progress events) של NEXUS — שלב 5, Analytics.
 *
 * כל פעולת למידה משמעותית במודולים נרשמת כאירוע קטן ומתוארך.
 * האירועים נשמרים דרך StorageService במפתח analytics.events.v1
 * (SQLite במכשיר, localStorage בדפדפן) ונכללים בגיבוי ה־JSON.
 */

export type ProgressEventType =
  | 'card_review'
  | 'academy_quiz'
  | 'ports_quiz'
  | 'subnet_practice'
  | 'issue_resolved';

export type ProgressModule = 'academy' | 'netlab' | 'toolbox';

export interface ProgressEvent {
  id: string;
  /** ISO — מתי האירוע קרה. */
  at: string;
  type: ProgressEventType;
  module: ProgressModule;
  /** נושא הכרטיסייה (card_review). */
  topic?: string;
  /** דירוג חזרה (card_review). */
  rating?: 'unknown' | 'partial' | 'known';
  /** ציון באחוזים (מבחנים/חידונים/תרגול). */
  scorePercent?: number;
  correct?: number;
  total?: number;
}

/** תקרה: שומרים לכל היותר את האירועים האחרונים, ישנים נגזמים. */
export const MAX_PROGRESS_EVENTS = 5000;

/** מיון כרונולוגי יציב (לפי זמן, ואז לפי id) בלי לשנות את הקלט. */
export function sortEvents(events: ProgressEvent[]): ProgressEvent[] {
  return [...events].sort(
    (a, b) => a.at.localeCompare(b.at) || a.id.localeCompare(b.id),
  );
}

/** גיזום לתקרה: נשארים האירועים החדשים ביותר. */
export function pruneEvents(
  events: ProgressEvent[],
  max: number = MAX_PROGRESS_EVENTS,
): ProgressEvent[] {
  const sorted = sortEvents(events);
  return sorted.length <= max ? sorted : sorted.slice(sorted.length - max);
}

/**
 * מיזוג אירועים בלי כפילויות לפי id (הקיים מנצח), ממוין ונגזם לתקרה.
 * זה מה שהופך backfill חוזר לבטוח: אותם id־ים דטרמיניסטיים לא ייכפלו.
 */
export function mergeEvents(
  existing: ProgressEvent[],
  incoming: ProgressEvent[],
  max: number = MAX_PROGRESS_EVENTS,
): ProgressEvent[] {
  const byId = new Map<string, ProgressEvent>();
  for (const event of existing) byId.set(event.id, event);
  for (const event of incoming) {
    if (!byId.has(event.id)) byId.set(event.id, event);
  }
  return pruneEvents([...byId.values()], max);
}

/** צורת ניסיון מבחן/חידון קיים, כפי שנשמר ב־Academy וב־NetLab. */
export interface AttemptLike {
  id: string;
  at: string;
  score: number;
  total: number;
  percent: number;
}

/**
 * Backfill חד־פעמי מהיסטוריה קיימת: ניסיונות מבחן Academy וחידון
 * פורטים הופכים לאירועים עם id דטרמיניסטי. לא ממציאים אירועי
 * חזרות כרטיסיות מהעבר — אין לנו את התאריכים שלהן.
 */
export function backfillEvents(
  academyAttempts: AttemptLike[],
  portsAttempts: AttemptLike[],
): ProgressEvent[] {
  const fromAttempts = (
    attempts: AttemptLike[],
    type: ProgressEventType,
    module: ProgressModule,
    prefix: string,
  ): ProgressEvent[] =>
    attempts
      .filter((a) => a && typeof a.at === 'string' && typeof a.percent === 'number')
      .map((a) => ({
        id: `backfill:${prefix}:${a.id}`,
        at: a.at,
        type,
        module,
        scorePercent: a.percent,
        correct: a.score,
        total: a.total,
      }));

  return [
    ...fromAttempts(academyAttempts, 'academy_quiz', 'academy', 'academy_quiz'),
    ...fromAttempts(portsAttempts, 'ports_quiz', 'netlab', 'ports_quiz'),
  ];
}
