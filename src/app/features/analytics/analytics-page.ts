import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ProgressService } from '../../core/progress.service';
import { AcademyService } from '../academy/academy.service';
import {
  buildInsights,
  computeStreaks,
  dueForecast,
  lastDaysActivity,
  scoreTrend,
  summarize,
  topicMastery,
} from './analytics';

/**
 * Analytics — שלב 5, הרחבה ראשונה:
 * רצפי למידה, פעילות 14 ימים, שליטה לפי נושא, מגמת ציונים,
 * תחזית חזרות ותובנות — הכול מאירועי התקדמות מקומיים, בלי שרת.
 */
@Component({
  selector: 'app-analytics',
  imports: [RouterLink],
  styleUrl: './analytics.css',
  templateUrl: './analytics.html',
})
export class Analytics {
  private readonly progress = inject(ProgressService);
  private readonly academy = inject(AcademyService);

  readonly events = this.progress.events;
  readonly hasEvents = computed(() => this.events().length > 0);
  readonly summary = computed(() => summarize(this.events()));
  readonly streaks = computed(() => computeStreaks(this.events()));
  readonly activity = computed(() => lastDaysActivity(this.events(), 14));
  readonly activityMax = computed(() =>
    Math.max(1, ...this.activity().map((d) => d.count)),
  );
  readonly topics = computed(() => topicMastery(this.academy.cards()));
  readonly trend = computed(() => scoreTrend(this.events()));
  readonly forecast = computed(() => dueForecast(this.academy.cards(), 7));
  readonly forecastMax = computed(() =>
    Math.max(1, ...this.forecast().days.map((d) => d.count)),
  );
  readonly insights = computed(() =>
    buildInsights(this.events(), this.academy.cards()),
  );

  /** גובה עמודה באחוזים, עם מינימום נראה לימים עם פעילות. */
  barHeight(count: number, max: number): number {
    if (count === 0) return 3;
    return Math.max(12, Math.round((count / max) * 100));
  }
}
