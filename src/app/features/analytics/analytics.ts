import type { ProgressEvent } from '../../core/progress';
import type { Flashcard } from '../academy/models';
import { isMastered } from '../academy/scheduling';

/**
 * לוגיקת Analytics טהורה (שלב 5): רצפים, פעילות יומית, שליטה לפי
 * נושא, תחזית חזרות, מגמת ציונים ותובנות. הכול לפי ימים מקומיים —
 * בלי תלות באזור הזמן של המכונה (הבדיקות בונות תאריכים מקומיים).
 */

const WEEKDAY_LABELS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];

/** מפתח יום מקומי: yyyy-mm-dd לפי השעון המקומי, לא UTC. */
export function localDayKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** מפתח היום המקומי של חותמת ISO, או null אם לא תקינה. */
export function dayKeyOfIso(at: string): string | null {
  const date = new Date(at);
  return Number.isNaN(date.getTime()) ? null : localDayKey(date);
}

/** מספר יום אבסולוטי ממפתח יום (לחישובי הפרש בלי בעיות DST). */
function dayNumber(dayKey: string): number {
  const [y, m, d] = dayKey.split('-').map(Number);
  return Date.UTC(y, m - 1, d) / 86_400_000;
}

function activeDayKeys(events: ProgressEvent[]): string[] {
  const keys = new Set<string>();
  for (const event of events) {
    const key = dayKeyOfIso(event.at);
    if (key) keys.add(key);
  }
  return [...keys].sort();
}

export interface Streaks {
  /** רצף ימים פעילים רצופים שמסתיים היום או אתמול (0 אם נשבר). */
  current: number;
  /** הרצף הארוך ביותר אי־פעם. */
  best: number;
  activeDays: number;
  lastActiveDay: string | null;
}

export function computeStreaks(events: ProgressEvent[], now = new Date()): Streaks {
  const days = activeDayKeys(events);
  if (days.length === 0) {
    return { current: 0, best: 0, activeDays: 0, lastActiveDay: null };
  }

  let best = 1;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    run = dayNumber(days[i]) - dayNumber(days[i - 1]) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }

  const today = localDayKey(now);
  const yesterday = localDayKey(
    new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1),
  );
  const daySet = new Set(days);
  let current = 0;
  if (daySet.has(today) || daySet.has(yesterday)) {
    let cursor = daySet.has(today) ? today : yesterday;
    while (daySet.has(cursor)) {
      current++;
      const [y, m, d] = cursor.split('-').map(Number);
      cursor = localDayKey(new Date(y, m - 1, d - 1));
    }
  }

  return { current, best, activeDays: days.length, lastActiveDay: days.at(-1) ?? null };
}

export interface DayActivity {
  dayKey: string;
  /** תווית יום בשבוע בעברית, למשל "ב׳". */
  weekdayLabel: string;
  /** תאריך קצר d/m. */
  dateLabel: string;
  count: number;
  isToday: boolean;
}

/** פעילות יומית ל־N הימים האחרונים (מהישן לחדש), כולל ימים ריקים. */
export function lastDaysActivity(
  events: ProgressEvent[],
  days = 14,
  now = new Date(),
): DayActivity[] {
  const counts = new Map<string, number>();
  for (const event of events) {
    const key = dayKeyOfIso(event.at);
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const todayKey = localDayKey(now);
  const out: DayActivity[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    const key = localDayKey(date);
    out.push({
      dayKey: key,
      weekdayLabel: WEEKDAY_LABELS[date.getDay()],
      dateLabel: `${date.getDate()}/${date.getMonth() + 1}`,
      count: counts.get(key) ?? 0,
      isToday: key === todayKey,
    });
  }
  return out;
}

export interface TopicMastery {
  topic: string;
  total: number;
  mastered: number;
  reviewed: number;
  /** אחוז כרטיסיות בשלות מתוך הנושא. */
  percent: number;
}

/** שליטה לפי נושא ב־Academy, ממוינת מהחלש לחזק. */
export function topicMastery(cards: Flashcard[]): TopicMastery[] {
  const byTopic = new Map<string, TopicMastery>();
  for (const card of cards) {
    const entry = byTopic.get(card.topic) ?? {
      topic: card.topic,
      total: 0,
      mastered: 0,
      reviewed: 0,
      percent: 0,
    };
    entry.total++;
    if (isMastered(card)) entry.mastered++;
    if (card.lastReviewedAt !== null) entry.reviewed++;
    byTopic.set(card.topic, entry);
  }
  return [...byTopic.values()]
    .map((t) => ({ ...t, percent: t.total === 0 ? 0 : Math.round((t.mastered / t.total) * 100) }))
    .sort(
      (a, b) =>
        a.percent - b.percent || b.total - a.total || a.topic.localeCompare(b.topic, 'he'),
    );
}

export interface DueDay {
  dayKey: string;
  weekdayLabel: string;
  dateLabel: string;
  count: number;
  isToday: boolean;
}

export interface DueForecast {
  days: DueDay[];
  /** מגיעות היום, כולל מאוחרות מהעבר. */
  dueToday: number;
  /** סך כל שמגיעות בחלון התחזית. */
  totalInWindow: number;
}

/** תחזית חזרות: כמה כרטיסיות מגיעות בכל אחד מהימים הקרובים (כולל היום). */
export function dueForecast(cards: Flashcard[], days = 7, now = new Date()): DueForecast {
  const todayKey = localDayKey(now);
  const todayNum = dayNumber(todayKey);
  const buckets = new Array<number>(days).fill(0);
  for (const card of cards) {
    const key = dayKeyOfIso(card.dueAt);
    if (!key) continue;
    const diff = dayNumber(key) - todayNum;
    if (diff <= 0) buckets[0]++;
    else if (diff < days) buckets[diff]++;
  }
  const out: DueDay[] = buckets.map((count, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    return {
      dayKey: localDayKey(date),
      weekdayLabel: WEEKDAY_LABELS[date.getDay()],
      dateLabel: `${date.getDate()}/${date.getMonth() + 1}`,
      count,
      isToday: i === 0,
    };
  });
  return {
    days: out,
    dueToday: buckets[0] ?? 0,
    totalInWindow: buckets.reduce((sum, n) => sum + n, 0),
  };
}

export interface ScorePoint {
  at: string;
  dateLabel: string;
  percent: number;
  /** תווית מקור בעברית: "מבחן Academy" / "חידון פורטים". */
  label: string;
}

/** מגמת ציונים: מבחני Academy וחידוני פורטים לאורך זמן, מהישן לחדש. */
export function scoreTrend(events: ProgressEvent[], limit = 12): ScorePoint[] {
  return events
    .filter(
      (e) =>
        (e.type === 'academy_quiz' || e.type === 'ports_quiz') &&
        typeof e.scorePercent === 'number',
    )
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(-limit)
    .map((e) => {
      const date = new Date(e.at);
      return {
        at: e.at,
        dateLabel: `${date.getDate()}/${date.getMonth() + 1}`,
        percent: e.scorePercent as number,
        label: e.type === 'academy_quiz' ? 'מבחן Academy' : 'חידון פורטים',
      };
    });
}

export interface AnalyticsSummary {
  totalEvents: number;
  cardReviews: number;
  quizzes: number;
  avgScorePercent: number | null;
  subnetPractices: number;
  issuesResolved: number;
}

export function summarize(events: ProgressEvent[]): AnalyticsSummary {
  const quizEvents = events.filter(
    (e) =>
      (e.type === 'academy_quiz' || e.type === 'ports_quiz') &&
      typeof e.scorePercent === 'number',
  );
  return {
    totalEvents: events.length,
    cardReviews: events.filter((e) => e.type === 'card_review').length,
    quizzes: quizEvents.length,
    avgScorePercent:
      quizEvents.length === 0
        ? null
        : Math.round(
            quizEvents.reduce((sum, e) => sum + (e.scorePercent as number), 0) /
              quizEvents.length,
          ),
    subnetPractices: events.filter((e) => e.type === 'subnet_practice').length,
    issuesResolved: events.filter((e) => e.type === 'issue_resolved').length,
  };
}

/**
 * תובנות טקסט דטרמיניסטיות מהנתונים הקיימים בלבד — בלי המצאות.
 * מחזיר עד 4 משפטים בעברית.
 */
export function buildInsights(
  events: ProgressEvent[],
  cards: Flashcard[],
  now = new Date(),
): string[] {
  const insights: string[] = [];
  const streaks = computeStreaks(events, now);
  const forecast = dueForecast(cards, 7, now);
  const topics = topicMastery(cards);
  const trend = scoreTrend(events, 50);

  if (forecast.dueToday > 0) {
    insights.push(
      `מחכות לך ${forecast.dueToday} כרטיסיות לחזרה היום — סשן קצר ב־Academy ישמור עליהן טריות.`,
    );
  } else if (cards.length > 0) {
    insights.push('אין חזרות שממתינות היום. זמן טוב למבחן או לתרגול Subnetting.');
  }

  const weakest = topics.find((t) => t.percent < 100);
  if (weakest && topics.some((t) => t.reviewed > 0)) {
    insights.push(
      `הנושא החלש ביותר כרגע הוא "${weakest.topic}": ${weakest.mastered}/${weakest.total} כרטיסיות בשלות. חזרה ממוקדת שם תיתן הכי הרבה.`,
    );
  }

  if (streaks.current >= 2) {
    insights.push(`רצף למידה של ${streaks.current} ימים 🔥 — פעילות קטנה היום שומרת עליו.`);
  } else if (streaks.current === 1 && streaks.lastActiveDay === localDayKey(now)) {
    insights.push('יום פעילות ראשון ברצף חדש — מחר יהיה היום השני.');
  } else if (streaks.lastActiveDay) {
    const gap = dayNumber(localDayKey(now)) - dayNumber(streaks.lastActiveDay);
    if (gap >= 2) {
      insights.push(
        `עברו ${gap} ימים מאז הפעילות האחרונה. חזרה קצרה היום תחזיר את הרצף בלי מאמץ.`,
      );
    }
  }

  if (trend.length >= 2) {
    const first = trend[0].percent;
    const last = trend.at(-1)?.percent ?? first;
    if (last > first) {
      insights.push(`הציונים במגמת עלייה: מ־${first}% ל־${last}% בניסיונות האחרונים.`);
    } else if (last < first) {
      insights.push(
        `הציון האחרון (${last}%) נמוך מהראשון בתקופה (${first}%) — שווה חזרה על הכרטיסיות לפני המבחן הבא.`,
      );
    }
  }

  return insights.slice(0, 4);
}
