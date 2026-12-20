import { Injectable, signal } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import {
  LocalStorageAdapter,
  migrateLocalStorageToAdapter,
  readLocalStorageEntries,
  type StorageAdapter,
  type StorageBackend,
} from './storage-adapter';

/**
 * שכבת אחסון מקומית של NEXUS — SQLite במכשיר, localStorage בדפדפן.
 *
 * הממשק הציבורי נשאר סינכרוני כמו שהיה (get/set/remove/exportAll/importAll),
 * כדי ששאר האפליקציה לא תשתנה:
 * - init() אסינכרוני (מחווט כ־AppInitializer) טוען את כל המפתחות למטמון
 *   בזיכרון לפני שנוצרות קומפוננטות/שירותים שקוראים אחסון ב־constructor.
 * - get קורא מהמטמון; set/remove מעדכנים מטמון מיד וכותבים ל־adapter
 *   בתור אסינכרוני מסודר (בלי מרוצי כתיבה). flush() ממתין לתור.
 * - ב־Native: SQLite אמיתי (kv_store + meta, ראו sqlite-adapter.ts),
 *   עם מיגרציה חד־פעמית מ־localStorage בהפעלה ראשונה.
 * - בדפדפן, או אם אתחול SQLite נכשל: localStorage. האפליקציה לא נתקעת.
 */
@Injectable({ providedIn: 'root' })
export class StorageService {
  /** באיזה backend האחסון רץ כרגע ('loading' עד סיום init). */
  readonly backend = signal<StorageBackend | 'loading'>('loading');
  /** שגיאת האתחול/כתיבה האחרונה, אם הייתה (למשל נפילה ל־fallback). */
  readonly lastError = signal<string | null>(null);

  private readonly cache = new Map<string, string>();
  private adapter: StorageAdapter | null = null;
  private initPromise: Promise<void> | null = null;
  private writeQueue: Promise<void> = Promise.resolve();

  /**
   * אתחול: בחירת adapter, מיגרציה ב־Native וטעינת המטמון.
   * הפרמטר מיועד לבדיקות (הזרקת adapter מזויף).
   */
  init(adapterFactory?: () => Promise<StorageAdapter>): Promise<void> {
    this.initPromise ??= this.doInit(adapterFactory);
    return this.initPromise;
  }

  private async doInit(adapterFactory?: () => Promise<StorageAdapter>): Promise<void> {
    try {
      const adapter = adapterFactory ? await adapterFactory() : await this.defaultAdapter();
      await adapter.init();
      if (adapter.backend === 'sqlite') {
        const migrated = await migrateLocalStorageToAdapter(
          adapter,
          readLocalStorageEntries(globalThis.localStorage),
          new Date().toISOString(),
        );
        if (migrated > 0) {
          console.info(`[NEXUS storage] migrated ${migrated} keys from localStorage to SQLite`);
        }
      }
      const entries = await adapter.loadAll();
      this.adapter = adapter;
      this.hydrate(entries);
      this.backend.set(adapter.backend);
    } catch (error) {
      // לעולם לא נתקעים בגלל אחסון: נופלים ל־localStorage ומדווחים.
      console.error('[NEXUS storage] init failed, falling back to localStorage', error);
      this.lastError.set(error instanceof Error ? error.message : String(error));
      const fallback = new LocalStorageAdapter();
      this.adapter = fallback;
      this.hydrate(await fallback.loadAll());
      this.backend.set('localstorage');
    }
  }

  private async defaultAdapter(): Promise<StorageAdapter> {
    if (Capacitor.isNativePlatform()) {
      const { SqliteStorageAdapter } = await import('./sqlite-adapter');
      return new SqliteStorageAdapter();
    }
    return new LocalStorageAdapter();
  }

  /** טעינה למטמון בלי לדרוס מפתחות שכבר נכתבו לפני סיום האתחול. */
  private hydrate(entries: Map<string, string>): void {
    for (const [key, rawValue] of entries) {
      if (!this.cache.has(key)) this.cache.set(key, rawValue);
    }
  }

  get<T>(key: string, fallback: T): T {
    const raw = this.cache.get(key);
    if (raw === undefined) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  set<T>(key: string, value: T): void {
    const rawValue = JSON.stringify(value);
    this.cache.set(key, rawValue);
    this.enqueue((adapter) => adapter.set(key, rawValue));
  }

  remove(key: string): void {
    this.cache.delete(key);
    this.enqueue((adapter) => adapter.remove(key));
  }

  /** ממתין שכל הכתיבות בתור יושלמו (למשל לפני reload אחרי ייבוא גיבוי). */
  flush(): Promise<void> {
    return this.writeQueue;
  }

  private enqueue(operation: (adapter: StorageAdapter) => Promise<void>): void {
    // אם כתיבה הגיעה לפני init (לא אמור לקרות עם AppInitializer) — מאתחלים.
    const ready = this.init();
    this.writeQueue = this.writeQueue
      .then(async () => {
        await ready;
        if (this.adapter) await operation(this.adapter);
      })
      .catch((error: unknown) => {
        console.error('[NEXUS storage] write failed', error);
        this.lastError.set(error instanceof Error ? error.message : String(error));
      });
  }

  /** ייצוא כל נתוני NEXUS כאובייקט JSON אחד (לגיבוי, פורמט version 1). */
  exportAll(): Record<string, unknown> {
    const data: Record<string, unknown> = {};
    for (const [key, rawValue] of this.cache) {
      try {
        data[key] = JSON.parse(rawValue);
      } catch {
        /* מדלגים על ערך פגום */
      }
    }
    return { app: 'NEXUS', version: 1, exportedAt: new Date().toISOString(), data };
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
