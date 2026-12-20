/**
 * שכבת Adapter אסינכרונית לאחסון של NEXUS.
 *
 * שני מימושים:
 * - SQLite אמיתי במכשיר (sqlite-adapter.ts, רק Native).
 * - localStorage בדפדפן/פיתוח, וגם כ־fallback אם אתחול SQLite נכשל —
 *   האפליקציה לעולם לא נתקעת בגלל אחסון.
 *
 * הערכים נשמרים כמחרוזות JSON גולמיות; הפרסור נעשה ב־StorageService.
 */

export type StorageBackend = 'sqlite' | 'localstorage';

export interface StorageAdapter {
  readonly backend: StorageBackend;
  /** הכנת ה־backend (יצירת טבלאות ב־SQLite; no-op ב־localStorage). */
  init(): Promise<void>;
  /** כל המפתחות והערכים הגולמיים (בלי קידומת). */
  loadAll(): Promise<Map<string, string>>;
  set(key: string, rawValue: string): Promise<void>;
  remove(key: string): Promise<void>;
  getMeta(key: string): Promise<string | null>;
  setMeta(key: string, value: string): Promise<void>;
}

export const STORAGE_PREFIX = 'nexus:';
const META_PREFIX = 'nexus-meta:';

/** ממשק מינימלי של Web Storage, כדי לאפשר בדיקות עם אובייקט מזויף. */
export interface KeyValueStorageLike {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** קורא את כל מפתחות NEXUS מ־localStorage (בלי הקידומת) כערכים גולמיים. */
export function readLocalStorageEntries(
  store: KeyValueStorageLike,
  prefix = STORAGE_PREFIX,
): Map<string, string> {
  const entries = new Map<string, string>();
  for (let i = 0; i < store.length; i++) {
    const k = store.key(i);
    if (k?.startsWith(prefix)) {
      const value = store.getItem(k);
      if (value !== null) entries.set(k.slice(prefix.length), value);
    }
  }
  return entries;
}

export class LocalStorageAdapter implements StorageAdapter {
  readonly backend = 'localstorage' as const;

  constructor(private readonly store: KeyValueStorageLike = globalThis.localStorage) {}

  async init(): Promise<void> {
    /* אין מה להכין */
  }

  async loadAll(): Promise<Map<string, string>> {
    return readLocalStorageEntries(this.store);
  }

  async set(key: string, rawValue: string): Promise<void> {
    this.store.setItem(STORAGE_PREFIX + key, rawValue);
  }

  async remove(key: string): Promise<void> {
    this.store.removeItem(STORAGE_PREFIX + key);
  }

  async getMeta(key: string): Promise<string | null> {
    return this.store.getItem(META_PREFIX + key);
  }

  async setMeta(key: string, value: string): Promise<void> {
    this.store.setItem(META_PREFIX + key, value);
  }
}

/**
 * מיגרציה חד־פעמית מ־localStorage ל־SQLite (הפעלה Native ראשונה).
 *
 * כללים:
 * - אם ביעד כבר יש נתונים — לא דורסים כלום, מחזירים 0.
 * - אם אין נתוני מקור — לא עושים כלום, מחזירים 0.
 * - אחרת מעתיקים את כל המפתחות, מסמנים meta, ומחזירים כמה הועתקו.
 *   עותק ה־localStorage נשאר כגיבוי (לא נמחק).
 */
export async function migrateLocalStorageToAdapter(
  target: StorageAdapter,
  sourceEntries: Map<string, string>,
  nowIso: string,
): Promise<number> {
  if (sourceEntries.size === 0) return 0;
  const existing = await target.loadAll();
  if (existing.size > 0) return 0;
  for (const [key, rawValue] of sourceEntries) {
    await target.set(key, rawValue);
  }
  await target.setMeta('migrated_from_localstorage_at', nowIso);
  return sourceEntries.size;
}
