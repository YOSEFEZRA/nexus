import { describe, expect, it } from 'vitest';
import {
  backfillEvents,
  mergeEvents,
  pruneEvents,
  type ProgressEvent,
} from '../../core/progress';
import type { Flashcard } from '../academy/models';
import {
  buildInsights,
  computeStreaks,
  dueForecast,
  lastDaysActivity,
  localDayKey,
  scoreTrend,
  summarize,
  topicMastery,
} from './analytics';

/** "עכשיו" קבוע בשעון מקומי — הבדיקות לא תלויות באזור הזמן של המכונה. */
const NOW = new Date(2026, 11, 20, 12, 0, 0);

/** חותמת ISO ליום מקומי יחסית ל־NOW (0 = היום, ‎-1 = אתמול). */
function at(dayOffset: number, hour = 12): string {
  return new Date(
    NOW.getFullYear(),
    NOW.getMonth(),
    NOW.getDate() + dayOffset,
    hour,
  ).toISOString();
}

let seq = 0;
function event(overrides: Partial<ProgressEvent> = {}): ProgressEvent {
  return {
    id: `e${seq++}`,
    at: at(0),
    type: 'card_review',
    module: 'academy',
    ...overrides,
  };
}

function card(overrides: Partial<Flashcard> = {}): Flashcard {
  return {
    id: `c${seq++}`,
    question: 'שאלה',
    answer: 'תשובה',
    topic: 'רשתות',
    seeded: true,
    intervalDays: 0,
    ease: 2.5,
    repetitions: 0,
    lapses: 0,
    dueAt: at(0),
    lastReviewedAt: null,
    ...overrides,
  };
}

describe('computeStreaks', () => {
  it('אין אירועים — הכול אפס', () => {
    expect(computeStreaks([], NOW)).toEqual({
      current: 0,
      best: 0,
      activeDays: 0,
      lastActiveDay: null,
    });
  });

  it('רצף שמסתיים היום, עם כמה אירועים באותו יום', () => {
    const events = [event({ at: at(-2) }), event({ at: at(-1) }), event({ at: at(0, 9) }), event({ at: at(0, 20) })];
    const streaks = computeStreaks(events, NOW);
    expect(streaks.current).toBe(3);
    expect(streaks.best).toBe(3);
    expect(streaks.activeDays).toBe(3);
    expect(streaks.lastActiveDay).toBe(localDayKey(NOW));
  });

  it('רצף שמסתיים אתמול עדיין נחשב נוכחי', () => {
    const events = [event({ at: at(-3) }), event({ at: at(-2) }), event({ at: at(-1) })];
    expect(computeStreaks(events, NOW).current).toBe(3);
  });

  it('רצף שנשבר לפני יומיים — נוכחי 0, מיטבי נשמר', () => {
    const events = [
      event({ at: at(-6) }),
      event({ at: at(-5) }),
      event({ at: at(-4) }),
      event({ at: at(-3) }),
    ];
    const streaks = computeStreaks(events, NOW);
    expect(streaks.current).toBe(0);
    expect(streaks.best).toBe(4);
    expect(streaks.activeDays).toBe(4);
  });
});

describe('lastDaysActivity', () => {
  it('מחזיר 14 ימים מהישן לחדש, עם ספירות ויום נוכחי מודגש', () => {
    const events = [event({ at: at(0) }), event({ at: at(0) }), event({ at: at(-13) }), event({ at: at(-20) })];
    const days = lastDaysActivity(events, 14, NOW);
    expect(days).toHaveLength(14);
    expect(days[0].count).toBe(1); // לפני 13 ימים
    expect(days.at(-1)?.count).toBe(2); // היום
    expect(days.at(-1)?.isToday).toBe(true);
    expect(days.filter((d) => d.isToday)).toHaveLength(1);
    expect(days.reduce((sum, d) => sum + d.count, 0)).toBe(3); // אירוע ישן מ־14 יום לא נספר
  });
});

describe('topicMastery', () => {
  it('מחשב בשלות לפי נושא וממיין מהחלש לחזק', () => {
    const cards = [
      card({ topic: 'DNS', repetitions: 3, lastReviewedAt: at(-1) }),
      card({ topic: 'DNS', repetitions: 0 }),
      card({ topic: 'IP', repetitions: 4, lastReviewedAt: at(-1) }),
      card({ topic: 'IP', repetitions: 5, lastReviewedAt: at(-1) }),
    ];
    const topics = topicMastery(cards);
    expect(topics.map((t) => t.topic)).toEqual(['DNS', 'IP']);
    expect(topics[0]).toMatchObject({ total: 2, mastered: 1, reviewed: 1, percent: 50 });
    expect(topics[1].percent).toBe(100);
  });
});

describe('dueForecast', () => {
  it('מאוחרות נספרות להיום, ומה שמעבר לחלון לא נספר', () => {
    const cards = [
      card({ dueAt: at(-3) }), // מאוחרת
      card({ dueAt: at(0, 23) }), // היום
      card({ dueAt: at(1) }),
      card({ dueAt: at(6) }),
      card({ dueAt: at(9) }), // מחוץ לחלון
    ];
    const forecast = dueForecast(cards, 7, NOW);
    expect(forecast.days).toHaveLength(7);
    expect(forecast.dueToday).toBe(2);
    expect(forecast.days[1].count).toBe(1);
    expect(forecast.days[6].count).toBe(1);
    expect(forecast.totalInWindow).toBe(4);
  });
});

describe('scoreTrend + summarize', () => {
  it('רק מבחנים וחידונים, ממוין כרונולוגית, עם ממוצע', () => {
    const events = [
      event({ type: 'ports_quiz', module: 'netlab', at: at(-1), scorePercent: 80 }),
      event({ type: 'academy_quiz', at: at(-3), scorePercent: 60 }),
      event({ type: 'card_review', at: at(0) }),
      event({ type: 'subnet_practice', module: 'netlab', at: at(0), scorePercent: 100 }),
      event({ type: 'issue_resolved', module: 'toolbox', at: at(0) }),
    ];
    const trend = scoreTrend(events);
    expect(trend.map((p) => p.percent)).toEqual([60, 80]);
    expect(trend.map((p) => p.label)).toEqual(['מבחן Academy', 'חידון פורטים']);
    expect(summarize(events)).toMatchObject({
      totalEvents: 5,
      cardReviews: 1,
      quizzes: 2,
      avgScorePercent: 70,
      subnetPractices: 1,
      issuesResolved: 1,
    });
  });
});

describe('buildInsights', () => {
  it('חזרות היום, נושא חלש ורצף — בלי המצאות', () => {
    const cards = [
      card({ topic: 'DNS', repetitions: 0, lastReviewedAt: at(-1), dueAt: at(0) }),
      card({ topic: 'IP', repetitions: 3, lastReviewedAt: at(-1), dueAt: at(3) }),
    ];
    const events = [event({ at: at(-1) }), event({ at: at(0) })];
    const insights = buildInsights(events, cards, NOW);
    expect(insights.some((i) => i.includes('1 כרטיסיות לחזרה היום'))).toBe(true);
    expect(insights.some((i) => i.includes('"DNS"'))).toBe(true);
    expect(insights.some((i) => i.includes('רצף למידה של 2 ימים'))).toBe(true);
  });

  it('הפסקה ארוכה מייצרת תובנת חזרה', () => {
    const insights = buildInsights([event({ at: at(-5) })], [], NOW);
    expect(insights.some((i) => i.includes('עברו 5 ימים'))).toBe(true);
  });
});

describe('backfill + merge + prune (core/progress)', () => {
  const academyAttempts = [
    { id: 'attempt-1', at: at(-4), score: 7, total: 14, percent: 50 },
    { id: 'attempt-2', at: at(-2), score: 10, total: 14, percent: 71 },
  ];
  const portsAttempts = [
    { id: 'ports-attempt-1', at: at(-1), score: 8, total: 10, percent: 80 },
  ];

  it('backfill יוצר אירועים עם id דטרמיניסטי', () => {
    const events = backfillEvents(academyAttempts, portsAttempts);
    expect(events.map((e) => e.id)).toEqual([
      'backfill:academy_quiz:attempt-1',
      'backfill:academy_quiz:attempt-2',
      'backfill:ports_quiz:ports-attempt-1',
    ]);
    expect(events[2]).toMatchObject({ type: 'ports_quiz', module: 'netlab', scorePercent: 80 });
  });

  it('מיזוג חוזר של אותו backfill לא יוצר כפילויות', () => {
    const first = mergeEvents([], backfillEvents(academyAttempts, portsAttempts));
    const second = mergeEvents(first, backfillEvents(academyAttempts, portsAttempts));
    expect(second).toHaveLength(3);
    expect(second.map((e) => e.id)).toEqual(first.map((e) => e.id));
  });

  it('גיזום תקרה שומר את החדשים ביותר', () => {
    const events = Array.from({ length: 10 }, (_, i) =>
      event({ id: `e${i}`, at: at(i - 9) }),
    );
    const pruned = pruneEvents(events, 4);
    expect(pruned.map((e) => e.id)).toEqual(['e6', 'e7', 'e8', 'e9']);
    expect(mergeEvents(events, [], 4)).toHaveLength(4);
  });
});
