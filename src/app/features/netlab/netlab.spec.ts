import { describe, expect, it } from 'vitest';
import { COMMANDS, COMMAND_CATEGORIES, filterCommands } from './commands';
import { dnsSteps, fakeIpForDomain, normalizeDomain } from './dns-sim';
import { PORTS, generatePortsQuiz, scorePortsQuiz } from './ports';

/** RNG דטרמיניסטי לבדיקות. */
function seededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

describe('מאגר הפורטים', () => {
  it('מכיל 20 שירותים בלי כפילויות ועם שדות מלאים', () => {
    expect(PORTS).toHaveLength(20);
    expect(new Set(PORTS.map((p) => p.service)).size).toBe(20);
    expect(new Set(PORTS.map((p) => p.portLabel)).size).toBe(20);
    for (const p of PORTS) {
      expect(p.port).toBeGreaterThan(0);
      expect(p.port).toBeLessThanOrEqual(65535);
      expect(p.description.length).toBeGreaterThan(5);
      expect(['TCP', 'UDP', 'TCP/UDP']).toContain(p.protocol);
    }
  });

  it('מכיל את הפורטים המרכזיים בערכים הנכונים', () => {
    const byService = new Map(PORTS.map((p) => [p.service, p]));
    expect(byService.get('HTTPS')?.port).toBe(443);
    expect(byService.get('DNS')?.port).toBe(53);
    expect(byService.get('SSH')?.port).toBe(22);
    expect(byService.get('DHCP')?.portLabel).toBe('67/68');
    expect(byService.get('PostgreSQL')?.port).toBe(5432);
  });
});

describe('חידון פורטים', () => {
  it('מייצר 10 שאלות תקינות בלי חזרת שירות', () => {
    const quiz = generatePortsQuiz(10, seededRng(42));
    expect(quiz).toHaveLength(10);
    expect(new Set(quiz.map((q) => q.entry.service)).size).toBe(10);
    for (const q of quiz) {
      expect(q.choices).toHaveLength(4);
      expect(new Set(q.choices).size).toBe(4);
      const correct = q.choices[q.correctIndex];
      expect(correct).toBe(
        q.direction === 'service-to-port' ? q.entry.portLabel : q.entry.service,
      );
      expect(q.explanation).toContain(q.entry.service);
    }
  });

  it('כולל שאלות בשני הכיוונים לאורך זרעים שונים', () => {
    const directions = new Set<string>();
    for (let seed = 1; seed <= 10; seed++) {
      for (const q of generatePortsQuiz(10, seededRng(seed))) {
        directions.add(q.direction);
      }
    }
    expect(directions).toEqual(new Set(['service-to-port', 'port-to-service']));
  });

  it('מנקד נכון', () => {
    const quiz = generatePortsQuiz(10, seededRng(3));
    const allRight = quiz.map((q) => q.correctIndex);
    expect(scorePortsQuiz(quiz, allRight)).toEqual({ score: 10, total: 10, percent: 100 });
    const none = quiz.map(() => null);
    expect(scorePortsQuiz(quiz, none).score).toBe(0);
  });
});

describe('סימולטור DNS', () => {
  it('מנרמל דומיינים ודוחה קלט לא תקין', () => {
    expect(normalizeDomain('https://www.Example.com/path?q=1')).toBe('www.example.com');
    expect(normalizeDomain(' example.co.il ')).toBe('example.co.il');
    expect(normalizeDomain('לא דומיין')).toBeNull();
    expect(normalizeDomain('localhost')).toBeNull();
    expect(normalizeDomain('example.123')).toBeNull();
    expect(normalizeDomain('-bad.com')).toBeNull();
  });

  it('IP מדומה דטרמיניסטי ומטווחי התיעוד', () => {
    const ip = fakeIpForDomain('example.com');
    expect(fakeIpForDomain('example.com')).toBe(ip);
    expect(ip).toMatch(/^(192\.0\.2|198\.51\.100|203\.0\.113)\.\d{1,3}$/);
  });

  it('בונה את כל הצעדים בסדר הנכון עם הדומיין וה־TLD', () => {
    const steps = dnsSteps('www.example.co.il');
    expect(steps.map((s) => s.id)).toEqual([
      'cache',
      'resolver',
      'root',
      'tld',
      'authoritative',
      'answer',
      'tcp',
      'tls',
      'http',
      'render',
    ]);
    const text = steps.map((s) => `${s.title} ${s.detail} ${s.wire ?? ''}`).join('\n');
    expect(text).toContain('www.example.co.il');
    expect(text).toContain('.il');
    expect(text).toContain(fakeIpForDomain('www.example.co.il'));
    for (const s of steps) {
      expect(s.title.length).toBeGreaterThan(3);
      expect(s.detail.length).toBeGreaterThan(20);
    }
  });
});

describe('מילון פקודות', () => {
  it('מכיל לפחות 24 פקודות בלי כפילויות ועם שדות מלאים', () => {
    expect(COMMANDS.length).toBeGreaterThanOrEqual(24);
    expect(new Set(COMMANDS.map((c) => c.name)).size).toBe(COMMANDS.length);
    for (const c of COMMANDS) {
      expect(COMMAND_CATEGORIES).toContain(c.category);
      expect(c.description.length).toBeGreaterThan(10);
      expect(c.example.length).toBeGreaterThan(2);
    }
  });

  it('מסנן לפי מערכת הפעלה, קטגוריה וחיפוש', () => {
    const linux = filterCommands('', 'linux', '');
    expect(linux.every((c) => c.os === 'linux' || c.os === 'both')).toBe(true);
    expect(linux.some((c) => c.name === 'dig')).toBe(true);
    expect(linux.some((c) => c.name === 'ipconfig')).toBe(false);

    const dns = filterCommands('', '', 'DNS');
    expect(dns.length).toBeGreaterThanOrEqual(3);
    expect(dns.every((c) => c.category === 'DNS')).toBe(true);

    expect(filterCommands('ping', '', '').map((c) => c.name)).toContain('ping');
    expect(filterCommands('אין־פקודה־כזו', '', '')).toEqual([]);
  });

  it('פקודות רגישות מסומנות כהקשר לימודי', () => {
    for (const name of ['nmap', 'tcpdump']) {
      const cmd = COMMANDS.find((c) => c.name === name);
      expect(cmd?.note).toBeTruthy();
    }
  });
});
