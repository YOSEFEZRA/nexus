import { computed, inject, Injectable, signal } from '@angular/core';
import { StorageService } from './storage.service';
import {
  backfillEvents,
  mergeEvents,
  pruneEvents,
  type AttemptLike,
  type ProgressEvent,
} from './progress';

const EVENTS_KEY = 'analytics.events.v1';
/** מפתחות ההיסטוריה הקיימת שמהם עושים backfill (קריאה גולמית, בלי תלות בשירותים). */
const ACADEMY_KEY = 'academy.networks.v1';
const NETLAB_KEY = 'netlab.ports.v1';

interface ProgressData {
  version: 1;
  events: ProgressEvent[];
}

export type NewProgressEvent = Omit<ProgressEvent, 'id' | 'at'> & { at?: string };

/**
 * ProgressService — רישום אירועי התקדמות מכל המודולים (שלב 5, Analytics).
 *
 * נשמר דרך StorageService (SQLite במכשיר, localStorage בדפדפן),
 * ולכן נכלל בגיבוי ה־JSON אוטומטית. בהפעלה ראשונה מתבצע backfill
 * מניסיונות המבחן/חידון הקיימים, עם id־ים דטרמיניסטיים כך
 * שהפעלות חוזרות לא יוצרות כפילויות.
 */
@Injectable({ providedIn: 'root' })
export class ProgressService {
  private readonly storage = inject(StorageService);
  private counter = 0;

  private readonly data = signal<ProgressData>(this.load());
  readonly events = computed(() => this.data().events);

  constructor() {
    this.backfillFromHistory();
  }

  private load(): ProgressData {
    const saved = this.storage.get<ProgressData | null>(EVENTS_KEY, null);
    if (saved && Array.isArray(saved.events)) {
      return { version: 1, events: pruneEvents(saved.events) };
    }
    return { version: 1, events: [] };
  }

  private persist(events: ProgressEvent[]): void {
    const next: ProgressData = { version: 1, events: pruneEvents(events) };
    this.data.set(next);
    this.storage.set(EVENTS_KEY, next);
  }

  /** רישום אירוע חדש (id וזמן נוצרים כאן, אלא אם ניתן זמן מפורש). */
  record(event: NewProgressEvent): void {
    const full: ProgressEvent = {
      ...event,
      id: `evt-${Date.now()}-${this.counter++}-${Math.random().toString(36).slice(2, 8)}`,
      at: event.at ?? new Date().toISOString(),
    };
    this.persist(mergeEvents(this.events(), [full]));
  }

  /**
   * Backfill מהיסטוריית ניסיונות קיימת. קורא את המפתחות הגולמיים
   * כדי לא ליצור תלות מעגלית בשירותי Academy/NetLab שמזריקים אותנו.
   */
  private backfillFromHistory(): void {
    const academy = this.storage.get<{ attempts?: AttemptLike[] } | null>(
      ACADEMY_KEY,
      null,
    );
    const netlab = this.storage.get<{ portsAttempts?: AttemptLike[] } | null>(
      NETLAB_KEY,
      null,
    );
    const incoming = backfillEvents(
      Array.isArray(academy?.attempts) ? academy.attempts : [],
      Array.isArray(netlab?.portsAttempts) ? netlab.portsAttempts : [],
    );
    if (incoming.length === 0) return;
    const merged = mergeEvents(this.events(), incoming);
    if (merged.length !== this.events().length) {
      this.persist(merged);
    }
  }
}
