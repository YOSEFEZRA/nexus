import type { StorageAdapter } from './storage-adapter';

/**
 * Adapter של SQLite אמיתי במכשיר, דרך @capacitor-community/sqlite v9.
 *
 * מסד 'nexus' עם שתי טבלאות:
 * - kv_store(key, value, updated_at) — כל נתוני האפליקציה כ־JSON לפי מפתח,
 *   בדיוק אותם מפתחות שהיו ב־localStorage (academy.*, netlab.*, toolbox.*).
 * - meta(key, value) — schema_version, סימון מיגרציה.
 *
 * למה kv_store ולא טבלאות מנורמלות (flashcards, snippets…)? ראו
 * docs/decisions.md — בקצרה: הממשק הסינכרוני והגיבוי נשארים זהים,
 * והנרמול ייעשה כשהנתונים ידרשו שאילתות, לא לפני.
 *
 * הקובץ נטען דינמית רק ב־Native, כך שבדפדפן/בדיקות הפלאגין לא נטען כלל.
 */

/** ממשק מינימלי של חיבור SQLite, כדי לאפשר בדיקות עם חיבור מזויף. */
export interface SqliteDbConnectionLike {
  open(): Promise<void>;
  execute(statements: string, transaction?: boolean): Promise<unknown>;
  run(statement: string, values?: unknown[], transaction?: boolean): Promise<unknown>;
  query(statement: string, values?: unknown[]): Promise<{ values?: Record<string, unknown>[] }>;
}

export type SqliteConnectionFactory = () => Promise<SqliteDbConnectionLike>;

const DB_NAME = 'nexus';
export const SCHEMA_VERSION = 1;

const DDL = `
CREATE TABLE IF NOT EXISTS kv_store (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS meta (
  key TEXT PRIMARY KEY,
  value TEXT
);
`;

/** יוצר חיבור אמיתי דרך הפלאגין (נטען דינמית, Native בלבד). */
async function createPluginConnection(): Promise<SqliteDbConnectionLike> {
  const { CapacitorSQLite, SQLiteConnection } = await import('@capacitor-community/sqlite');
  const sqlite = new SQLiteConnection(CapacitorSQLite);
  const existing = await sqlite.isConnection(DB_NAME, false);
  if (existing.result) {
    return sqlite.retrieveConnection(DB_NAME, false);
  }
  return sqlite.createConnection(DB_NAME, false, 'no-encryption', SCHEMA_VERSION, false);
}

export class SqliteStorageAdapter implements StorageAdapter {
  readonly backend = 'sqlite' as const;
  private db: SqliteDbConnectionLike | null = null;

  constructor(private readonly connect: SqliteConnectionFactory = createPluginConnection) {}

  async init(): Promise<void> {
    if (this.db) return;
    const db = await this.connect();
    await db.open();
    await db.execute(DDL);
    await db.run(
      'INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO NOTHING',
      ['schema_version', String(SCHEMA_VERSION)],
    );
    this.db = db;
  }

  private requireDb(): SqliteDbConnectionLike {
    if (!this.db) throw new Error('SQLite adapter used before init()');
    return this.db;
  }

  async loadAll(): Promise<Map<string, string>> {
    const { values } = await this.requireDb().query('SELECT key, value FROM kv_store');
    const entries = new Map<string, string>();
    for (const row of values ?? []) {
      if (typeof row['key'] === 'string' && typeof row['value'] === 'string') {
        entries.set(row['key'], row['value']);
      }
    }
    return entries;
  }

  async set(key: string, rawValue: string): Promise<void> {
    await this.requireDb().run(
      `INSERT INTO kv_store (key, value, updated_at) VALUES (?, ?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      [key, rawValue, new Date().toISOString()],
    );
  }

  async remove(key: string): Promise<void> {
    await this.requireDb().run('DELETE FROM kv_store WHERE key = ?', [key]);
  }

  async getMeta(key: string): Promise<string | null> {
    const { values } = await this.requireDb().query('SELECT value FROM meta WHERE key = ?', [key]);
    const value = values?.[0]?.['value'];
    return typeof value === 'string' ? value : null;
  }

  async setMeta(key: string, value: string): Promise<void> {
    await this.requireDb().run(
      `INSERT INTO meta (key, value) VALUES (?, ?)
       ON CONFLICT(key) DO UPDATE SET value = excluded.value`,
      [key, value],
    );
  }
}
