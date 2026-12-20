import { describe, expect, it } from 'vitest';
import {
  LocalStorageAdapter,
  migrateLocalStorageToAdapter,
  readLocalStorageEntries,
  type KeyValueStorageLike,
  type StorageAdapter,
  type StorageBackend,
} from './storage-adapter';
import { SqliteStorageAdapter, type SqliteDbConnectionLike } from './sqlite-adapter';
import { StorageService } from './storage.service';

/** Adapter מזויף בזיכרון, עם עיכובים אופציונליים לבדיקת סדר כתיבות. */
class FakeAdapter implements StorageAdapter {
  readonly data = new Map<string, string>();
  readonly meta = new Map<string, string>();
  readonly completed: string[] = [];
  delays: number[] = [];

  constructor(readonly backend: StorageBackend = 'sqlite') {}

  async init(): Promise<void> {}

  async loadAll(): Promise<Map<string, string>> {
    return new Map(this.data);
  }

  private async delay(): Promise<void> {
    const ms = this.delays.shift() ?? 0;
    if (ms > 0) await new Promise((resolve) => setTimeout(resolve, ms));
  }

  async set(key: string, rawValue: string): Promise<void> {
    await this.delay();
    this.data.set(key, rawValue);
    this.completed.push(`set:${key}=${rawValue}`);
  }

  async remove(key: string): Promise<void> {
    await this.delay();
    this.data.delete(key);
    this.completed.push(`remove:${key}`);
  }

  async getMeta(key: string): Promise<string | null> {
    return this.meta.get(key) ?? null;
  }

  async setMeta(key: string, value: string): Promise<void> {
    this.meta.set(key, value);
  }
}

class FakeLocalStorage implements KeyValueStorageLike {
  private readonly map = new Map<string, string>();
  get length(): number {
    return this.map.size;
  }
  key(index: number): string | null {
    return [...this.map.keys()][index] ?? null;
  }
  getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  removeItem(key: string): void {
    this.map.delete(key);
  }
}

describe('StorageService hydration ומטמון', () => {
  it('טוען מפתחות מה־adapter למטמון וקורא סינכרונית', async () => {
    const adapter = new FakeAdapter();
    adapter.data.set('academy.networks.v1', JSON.stringify({ cards: [1, 2] }));
    adapter.data.set('broken', '{not json');
    const storage = new StorageService();
    await storage.init(async () => adapter);
    expect(storage.backend()).toBe('sqlite');
    expect(storage.get('academy.networks.v1', null)).toEqual({ cards: [1, 2] });
    expect(storage.get('missing', 'fallback')).toBe('fallback');
    expect(storage.get('broken', 'fallback')).toBe('fallback');
  });

  it('set/remove מעדכנים מטמון מיד ומגיעים ל־adapter אחרי flush', async () => {
    const adapter = new FakeAdapter();
    const storage = new StorageService();
    await storage.init(async () => adapter);
    storage.set('toolbox.snippets.v1', { items: [] });
    expect(storage.get('toolbox.snippets.v1', null)).toEqual({ items: [] });
    await storage.flush();
    expect(adapter.data.get('toolbox.snippets.v1')).toBe('{"items":[]}');
    storage.remove('toolbox.snippets.v1');
    expect(storage.get('toolbox.snippets.v1', null)).toBeNull();
    await storage.flush();
    expect(adapter.data.has('toolbox.snippets.v1')).toBe(false);
  });

  it('כתיבות מתבצעות בסדר גם כשהראשונה איטית מהשנייה', async () => {
    const adapter = new FakeAdapter();
    const storage = new StorageService();
    await storage.init(async () => adapter);
    adapter.delays = [30, 0, 0];
    storage.set('k', 'first');
    storage.set('k', 'second');
    storage.remove('k');
    await storage.flush();
    expect(adapter.completed).toEqual(['set:k="first"', 'set:k="second"', 'remove:k']);
    expect(adapter.data.has('k')).toBe(false);
  });
});

describe('מיגרציה מ־localStorage', () => {
  it('מעתיקה הכול ליעד ריק ומסמנת meta', async () => {
    const target = new FakeAdapter();
    const source = new Map([
      ['academy.networks.v1', '{"cards":[]}'],
      ['netlab.ports.v1', '{"best":80}'],
    ]);
    const migrated = await migrateLocalStorageToAdapter(target, source, '2026-12-20T00:00:00.000Z');
    expect(migrated).toBe(2);
    expect(target.data.get('netlab.ports.v1')).toBe('{"best":80}');
    expect(target.meta.get('migrated_from_localstorage_at')).toBe('2026-12-20T00:00:00.000Z');
  });

  it('לא דורסת יעד לא ריק ולא עושה כלום בלי מקור', async () => {
    const target = new FakeAdapter();
    target.data.set('k', '"sqlite-value"');
    const migrated = await migrateLocalStorageToAdapter(
      target,
      new Map([['k', '"local-value"']]),
      '2026-12-20T00:00:00.000Z',
    );
    expect(migrated).toBe(0);
    expect(target.data.get('k')).toBe('"sqlite-value"');
    expect(await migrateLocalStorageToAdapter(new FakeAdapter(), new Map(), 'x')).toBe(0);
  });

  it('init עם backend sqlite ממגר מפתחות nexus:* מה־localStorage האמיתי', async () => {
    localStorage.clear();
    localStorage.setItem('nexus:toolbox.issues.v1', '{"issues":[]}');
    localStorage.setItem('other-app:key', '"ignore"');
    try {
      const adapter = new FakeAdapter('sqlite');
      const storage = new StorageService();
      await storage.init(async () => adapter);
      expect(storage.get('toolbox.issues.v1', null)).toEqual({ issues: [] });
      expect(adapter.data.has('toolbox.issues.v1')).toBe(true);
      expect(adapter.meta.has('migrated_from_localstorage_at')).toBe(true);
      // עותק ה־localStorage נשאר כגיבוי
      expect(localStorage.getItem('nexus:toolbox.issues.v1')).toBe('{"issues":[]}');
    } finally {
      localStorage.clear();
    }
  });
});

describe('גיבוי export/import', () => {
  it('roundtrip שומר פורמט version 1 ואת כל הנתונים', async () => {
    const source = new StorageService();
    await source.init(async () => new FakeAdapter());
    source.set('a', { x: 1 });
    source.set('b', [1, 2, 3]);
    const backup = source.exportAll();
    expect(backup['app']).toBe('NEXUS');
    expect(backup['version']).toBe(1);

    const targetAdapter = new FakeAdapter();
    const target = new StorageService();
    await target.init(async () => targetAdapter);
    expect(target.importAll(backup)).toBe(2);
    await target.flush();
    expect(target.get('a', null)).toEqual({ x: 1 });
    expect(targetAdapter.data.get('b')).toBe('[1,2,3]');
    expect(() => target.importAll({ nope: true })).toThrow();
  });
});

describe('fallback כשאתחול נכשל', () => {
  it('נופל ל־localStorage, מדווח שגיאה, והנתונים עדיין נגישים', async () => {
    localStorage.clear();
    localStorage.setItem('nexus:academy.networks.v1', '{"cards":[9]}');
    try {
      const storage = new StorageService();
      await storage.init(async () => {
        throw new Error('sqlite boom');
      });
      expect(storage.backend()).toBe('localstorage');
      expect(storage.lastError()).toContain('sqlite boom');
      expect(storage.get('academy.networks.v1', null)).toEqual({ cards: [9] });
      storage.set('new-key', 42);
      await storage.flush();
      expect(localStorage.getItem('nexus:new-key')).toBe('42');
    } finally {
      localStorage.clear();
    }
  });
});

describe('LocalStorageAdapter', () => {
  it('מבודד בקידומת nexus: ולא קורא מפתחות של אחרים', async () => {
    const store = new FakeLocalStorage();
    store.setItem('nexus:a', '1');
    store.setItem('other:b', '2');
    const adapter = new LocalStorageAdapter(store);
    expect([...(await adapter.loadAll()).keys()]).toEqual(['a']);
    expect(readLocalStorageEntries(store).get('a')).toBe('1');
    await adapter.set('c', '3');
    expect(store.getItem('nexus:c')).toBe('3');
    await adapter.remove('a');
    expect(store.getItem('nexus:a')).toBeNull();
  });
});

describe('SqliteStorageAdapter (חיבור מזויף)', () => {
  function fakeDb(rows: Record<string, unknown>[] = []) {
    const calls: { sql: string; values?: unknown[] }[] = [];
    const db: SqliteDbConnectionLike = {
      open: async () => {},
      execute: async (sql) => {
        calls.push({ sql });
      },
      run: async (sql, values) => {
        calls.push({ sql, values });
      },
      query: async (sql, values) => {
        calls.push({ sql, values });
        return { values: rows };
      },
    };
    return { db, calls };
  }

  it('init יוצר kv_store + meta ורושם schema_version', async () => {
    const { db, calls } = fakeDb();
    const adapter = new SqliteStorageAdapter(async () => db);
    await adapter.init();
    expect(calls[0].sql).toContain('CREATE TABLE IF NOT EXISTS kv_store');
    expect(calls[0].sql).toContain('CREATE TABLE IF NOT EXISTS meta');
    expect(calls[1].sql).toContain('INSERT INTO meta');
    expect(calls[1].values).toEqual(['schema_version', '1']);
  });

  it('set עושה upsert עם updated_at, loadAll ממפה שורות, remove מוחק', async () => {
    const { db, calls } = fakeDb([{ key: 'a', value: '{"x":1}' }]);
    const adapter = new SqliteStorageAdapter(async () => db);
    await adapter.init();
    await adapter.set('a', '{"x":1}');
    const upsert = calls.find((c) => c.sql.includes('INSERT INTO kv_store'));
    expect(upsert?.sql).toContain('ON CONFLICT(key) DO UPDATE');
    expect(upsert?.values?.[0]).toBe('a');
    expect(upsert?.values?.[1]).toBe('{"x":1}');
    expect(typeof upsert?.values?.[2]).toBe('string');
    expect((await adapter.loadAll()).get('a')).toBe('{"x":1}');
    await adapter.remove('a');
    expect(calls.at(-1)?.sql).toContain('DELETE FROM kv_store');
    expect(calls.at(-1)?.values).toEqual(['a']);
  });

  it('getMeta/setMeta עובדים מול טבלת meta', async () => {
    const { db, calls } = fakeDb([{ value: '2026-12-20' }]);
    const adapter = new SqliteStorageAdapter(async () => db);
    await adapter.init();
    expect(await adapter.getMeta('migrated_from_localstorage_at')).toBe('2026-12-20');
    await adapter.setMeta('k', 'v');
    expect(calls.at(-1)?.values).toEqual(['k', 'v']);
  });
});
