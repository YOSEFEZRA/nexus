import { describe, expect, it } from 'vitest';
import {
  bitwise,
  convertBase,
  convertDataUnits,
  formatAmount,
  parseInBase,
} from './converters';
import {
  filterIssues,
  issueCounts,
  parseTags,
  seedIssues,
  validateIssue,
} from './issues';
import {
  PASSPHRASE_WORDS,
  generatePassphrase,
  generatePassword,
  strengthLabel,
  type Rng,
} from './password';
import { REGEX_EXAMPLES, buildSegments, runRegex } from './regex-tool';
import {
  filterSnippets,
  seedSnippets,
  validateSnippet,
} from './snippets';

/** RNG דטרמיניסטי לבדיקות: מחזיר 0,1,2,... במודולו המקסימום. */
function sequentialRng(): Rng {
  let n = 0;
  return (max) => n++ % max;
}

describe('ממיר בסיסים', () => {
  it('ממיר עשרוני לכל הבסיסים', () => {
    const r = convertBase('255', 10)!;
    expect(r.binary).toBe('11111111');
    expect(r.octal).toBe('377');
    expect(r.hex).toBe('FF');
  });

  it('ממיר מהקס ובינארי חזרה, עם קידומות', () => {
    expect(convertBase('0xFF', 16)!.decimal).toBe('255');
    expect(convertBase('0b1010', 2)!.decimal).toBe('10');
    expect(convertBase('777', 8)!.decimal).toBe('511');
  });

  it('תומך במספרים גדולים מ־Number.MAX_SAFE_INTEGER', () => {
    const big = '123456789012345678901234567890';
    const r = convertBase(big, 10)!;
    expect(convertBase(r.hex, 16)!.decimal).toBe(big);
    expect(convertBase(r.binary, 2)!.decimal).toBe(big);
  });

  it('דוחה ספרות שלא שייכות לבסיס וקלט ריק', () => {
    expect(parseInBase('102', 2)).toBeNull();
    expect(parseInBase('8', 8)).toBeNull();
    expect(parseInBase('12a', 10)).toBeNull();
    expect(parseInBase('', 10)).toBeNull();
    expect(parseInBase('-10', 10)).toBe(-10n);
  });
});

describe('פעולות ביטים', () => {
  it('AND/OR/XOR עם ייצוג מיושר', () => {
    expect(bitwise(12n, 10n, 'AND')!.result).toBe(8n);
    expect(bitwise(12n, 10n, 'OR')!.result).toBe(14n);
    expect(bitwise(12n, 10n, 'XOR')!.result).toBe(6n);
    const r = bitwise(12n, 10n, 'AND')!;
    expect(r.aBinary).toBe('00001100');
    expect(r.bBinary).toBe('00001010');
    expect(r.resultBinary).toBe('00001000');
  });

  it('NOT בתוך רוחב נתון', () => {
    expect(bitwise(0n, 0n, 'NOT', 8)!.result).toBe(255n);
    expect(bitwise(0b1010n, 0n, 'NOT', 8)!.result).toBe(0b11110101n);
    expect(bitwise(0n, 0n, 'NOT', 4)!.result).toBe(15n);
  });

  it('הזזות: שמאלה מכפיל ב־2, ימינה מחלק', () => {
    expect(bitwise(3n, 2n, 'SHL')!.result).toBe(12n);
    expect(bitwise(12n, 2n, 'SHR')!.result).toBe(3n);
    expect(bitwise(7n, 1n, 'SHR')!.result).toBe(3n);
  });

  it('דוחה שליליים והזזה גדולה מדי', () => {
    expect(bitwise(-1n, 1n, 'AND')).toBeNull();
    expect(bitwise(1n, 64n, 'SHL')).toBeNull();
  });
});

describe('יחידות נתונים', () => {
  it('מבחין בין 1000 ל־1024', () => {
    const decimal = convertDataUnits(1, 'KB', 'decimal')!;
    const binary = convertDataUnits(1, 'KB', 'binary')!;
    expect(decimal.find((r) => r.unit === 'byte')!.value).toBe(1000);
    expect(binary.find((r) => r.unit === 'byte')!.value).toBe(1024);
    expect(binary.find((r) => r.unit === 'KB')!.label).toBe('KiB');
  });

  it('8 ביט = בית אחד, ו־1TB עשרוני הוא כ־931GiB', () => {
    expect(convertDataUnits(8, 'bit', 'decimal')!.find((r) => r.unit === 'byte')!.value).toBe(1);
    const tb = convertDataUnits(1, 'TB', 'decimal')!;
    const gib = tb.find((r) => r.unit === 'GB')!.value * 1e9 / 1024 ** 3;
    expect(Math.round(gib)).toBe(931);
  });

  it('דוחה ערכים לא תקינים ומעצב מספרים', () => {
    expect(convertDataUnits(-1, 'GB', 'decimal')).toBeNull();
    expect(convertDataUnits(NaN, 'GB', 'decimal')).toBeNull();
    expect(formatAmount(1000)).toBe('1,000');
    expect(formatAmount(0)).toBe('0');
  });
});

describe('בודק Regex', () => {
  it('מוצא התאמות עם אינדקסים ומקטעי הדגשה', () => {
    const r = runRegex('\\d+', 'g', 'a12 b345');
    expect(r.error).toBeNull();
    expect(r.matches.map((m) => m.text)).toEqual(['12', '345']);
    expect(r.matches[0].index).toBe(1);
    expect(r.segments.filter((s) => s.highlight).map((s) => s.text)).toEqual(['12', '345']);
    expect(r.segments.map((s) => s.text).join('')).toBe('a12 b345');
  });

  it('בלי דגל g מחזיר רק התאמה ראשונה, וקבוצות לכידה עובדות', () => {
    const r = runRegex('(\\d{2})/(\\d{2})/(\\d{4})', '', '03/05/2000 וגם 20/12/2026');
    expect(r.matches).toHaveLength(1);
    expect(r.matches[0].groups).toEqual(['03', '05', '2000']);
  });

  it('דגלים i ו־m משנים התנהגות', () => {
    expect(runRegex('abc', 'gi', 'ABC abc').matches).toHaveLength(2);
    expect(runRegex('^b', 'gm', 'a\nb').matches).toHaveLength(1);
    expect(runRegex('^b', 'g', 'a\nb').matches).toHaveLength(0);
  });

  it('תבנית לא תקינה וטקסט ארוך מדי מחזירים שגיאה, לא חריגה', () => {
    expect(runRegex('([', 'g', 'text').error).toContain('לא תקינה');
    expect(runRegex('a', 'g', 'x'.repeat(5001)).error).toContain('ארוך מדי');
    expect(runRegex('', 'g', 'text').error).not.toBeNull();
  });

  it('התאמות ריקות לא נתקעות, והדוגמאות המובנות תקינות', () => {
    const r = runRegex('x*', 'g', 'ab');
    expect(r.error).toBeNull();
    for (const ex of REGEX_EXAMPLES) {
      const res = runRegex(ex.pattern, ex.flags, ex.sample);
      expect(res.error).toBeNull();
      expect(res.matches.length).toBeGreaterThan(0);
    }
    expect(buildSegments('abc', [])).toEqual([{ text: 'abc', highlight: false }]);
  });
});

describe('מחולל סיסמאות', () => {
  const allClasses = {
    length: 16, lower: true, upper: true, digits: true,
    symbols: true, excludeAmbiguous: false,
  };

  it('מכבד אורך וכולל תו מכל קבוצה שנבחרה', () => {
    const { password } = generatePassword(allClasses, sequentialRng());
    expect(password).toHaveLength(16);
    expect(password).toMatch(/[a-z]/);
    expect(password).toMatch(/[A-Z]/);
    expect(password).toMatch(/[0-9]/);
    expect(password).toMatch(/[^a-zA-Z0-9]/);
  });

  it('החרגת מבלבלים מסירה 0/O/1/l/I', () => {
    for (let i = 0; i < 20; i++) {
      const { password } = generatePassword(
        { ...allClasses, length: 32, excludeAmbiguous: true },
        sequentialRng(),
      );
      expect(password).not.toMatch(/[0O1lI]/);
    }
  });

  it('רק קבוצה אחת = רק התווים שלה, ואנטרופיה מחושבת נכון', () => {
    const digitsOnly = generatePassword(
      { length: 10, lower: false, upper: false, digits: true, symbols: false, excludeAmbiguous: false },
      sequentialRng(),
    );
    expect(digitsOnly.password).toMatch(/^\d{10}$/);
    expect(digitsOnly.entropyBits).toBe(Math.round(10 * Math.log2(10)));
    expect(strengthLabel(30)).toBe('חלשה');
    expect(strengthLabel(90)).toBe('חזקה מאוד');
  });

  it('זורק על אפשרויות לא תקינות', () => {
    expect(() => generatePassword({ ...allClasses, length: 3 }, sequentialRng())).toThrow();
    expect(() =>
      generatePassword(
        { length: 16, lower: false, upper: false, digits: false, symbols: false, excludeAmbiguous: false },
        sequentialRng(),
      ),
    ).toThrow();
  });

  it('Passphrase: מילים מהרשימה, מפריד ואנטרופיה', () => {
    expect(PASSPHRASE_WORDS.length).toBeGreaterThanOrEqual(64);
    expect(new Set(PASSPHRASE_WORDS).size).toBe(PASSPHRASE_WORDS.length);
    const phrase = generatePassphrase(5, '-', sequentialRng());
    const words = phrase.password.split('-');
    expect(words).toHaveLength(5);
    for (const w of words) expect(PASSPHRASE_WORDS).toContain(w);
    expect(phrase.entropyBits).toBe(Math.round(5 * Math.log2(PASSPHRASE_WORDS.length)));
    expect(() => generatePassphrase(3, '-', sequentialRng())).toThrow();
  });
});

describe('קטעי קוד', () => {
  it('seed תקין: 16 קטעים, מזהים ייחודיים, שדות מלאים', () => {
    const seed = seedSnippets();
    expect(seed).toHaveLength(16);
    expect(new Set(seed.map((s) => s.id)).size).toBe(16);
    for (const s of seed) {
      expect(s.title.trim()).not.toBe('');
      expect(s.code.trim()).not.toBe('');
      expect(s.explanation.trim()).not.toBe('');
    }
  });

  it('חיפוש, סינון קטגוריה ומועדפים קודם', () => {
    const seed = seedSnippets();
    expect(filterSnippets(seed, 'git commit', '', false).length).toBeGreaterThan(0);
    expect(filterSnippets(seed, '', 'SQL', false).every((s) => s.category === 'SQL')).toBe(true);
    const withFav = seed.map((s, i) => (i === seed.length - 1 ? { ...s, favorite: true } : s));
    expect(filterSnippets(withFav, '', '', false)[0].favorite).toBe(true);
    expect(filterSnippets(withFav, '', '', true)).toHaveLength(1);
  });

  it('ולידציה דורשת כותרת וקוד', () => {
    const base = { title: 'x', language: 'TS', category: 'כללי', code: 'y', explanation: '' };
    expect(validateSnippet(base)).toBeNull();
    expect(validateSnippet({ ...base, title: ' ' })).not.toBeNull();
    expect(validateSnippet({ ...base, code: '' })).not.toBeNull();
  });
});

describe('יומן תקלות', () => {
  it('seed: 3 דוגמאות עם סטטוסים ותגיות', () => {
    const seed = seedIssues(new Date('2026-12-20T12:00:00.000Z'));
    expect(seed).toHaveLength(3);
    expect(issueCounts(seed)).toEqual({ open: 1, resolved: 2 });
    for (const i of seed) expect(i.tags.length).toBeGreaterThan(0);
  });

  it('חיפוש, סינון סטטוס/תגית, פתוחות קודם', () => {
    const seed = seedIssues(new Date('2026-12-20T12:00:00.000Z'));
    expect(filterIssues(seed, 'cors', '', '')).toHaveLength(1);
    expect(filterIssues(seed, '', 'open', '')).toHaveLength(1);
    expect(filterIssues(seed, '', '', 'dns')).toHaveLength(1);
    expect(filterIssues(seed, '', '', '')[0].status).toBe('open');
  });

  it('parseTags מנקה כפילויות, וולידציה דורשת פתרון למה שנפתר', () => {
    expect(parseTags('Angular, network angular  DNS')).toEqual(['angular', 'network', 'dns']);
    const base = {
      title: 'x', symptom: 'y', cause: '', solution: '', tags: [], status: 'open' as const,
    };
    expect(validateIssue(base)).toBeNull();
    expect(validateIssue({ ...base, status: 'resolved' })).not.toBeNull();
    expect(validateIssue({ ...base, status: 'resolved', solution: 'תוקן' })).toBeNull();
    expect(validateIssue({ ...base, symptom: '' })).not.toBeNull();
  });
});
