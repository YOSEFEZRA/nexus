import { Injectable } from '@angular/core';

/**
 * שכבת אחסון מקומית של NEXUS.
 *
 * שלב 1 (שלד): localStorage — פשוט, עובד בדפדפן וב־Capacitor WebView,
 * ושורד סגירה ופתיחה של האפליקציה בלי אינטרנט.
 *
 * TODO (שלב 1 מלא / שלב 2): להחליף את המימוש הפנימי ב־SQLite
 * (למשל @capacitor-community/sqlite) עם הטבלאות מהתוכנית:
 * tracks, concepts, flashcards, quiz_questions, quiz_attempts,
 * commands, snippets, progress_events, settings.
 * הממשק הציבורי (get/set/remove/exportAll/importAll) יישאר זהה,
 * כך ששאר האפליקציה לא תצטרך להשתנות.
 */
@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly prefix = 'nexus:';

  get<T>(key: string, fallback: T): T {
    try {
      const raw = localStorage.getItem(this.prefix + key);
      return raw === null ? fallback : (JSON.parse(raw) as T);
    } catch {
      return fallback;
    }
  }

  set<T>(key: string, value: T): void {
    localStorage.setItem(this.prefix + key, JSON.stringify(value));
  }

  remove(key: string): void {
    localStorage.removeItem(this.prefix + key);
  }

  /** ייצוא כל נתוני NEXUS כאובייקט JSON אחד (לגיבוי). */
  exportAll(): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(this.prefix)) {
        try {
          out[k.slice(this.prefix.length)] = JSON.parse(localStorage.getItem(k) ?? 'null');
        } catch {
          /* מדלגים על ערך פגום */
        }
      }
    }
    return { app: 'NEXUS', version: 1, exportedAt: new Date().toISOString(), data: out };
  }

  /** ייבוא גיבוי שיוצא מ־exportAll. מחזיר כמה מפתחות שוחזרו. */
  importAll(payload: unknown): number {
    const data = (payload as { data?: Record<string, unknown> })?.data;
    if (!data || typeof data !== 'object') {
      throw new Error('קובץ גיבוי לא תקין');
    }
    let count = 0;
    for (const [key, value] of Object.entries(data)) {
      this.set(key, value);
      count++;
    }
    return count;
  }
}
