/**
 * בודק Regex של Toolbox — לוגיקה טהורה.
 * ההדגשה נבנית ממקטעים (segments) ולא מ־innerHTML, כך שטקסט המשתמש
 * אף פעם לא מתפרש כ־HTML.
 */

export const MAX_REGEX_TEXT = 5000;
export const MAX_REGEX_PATTERN = 500;
const MAX_MATCHES = 500;

export interface RegexMatch {
  index: number;
  text: string;
  /** קבוצות לכידה לפי סדר; undefined לקבוצה שלא השתתפה בהתאמה. */
  groups: (string | undefined)[];
}

export interface HighlightSegment {
  text: string;
  highlight: boolean;
}

export interface RegexRunResult {
  matches: RegexMatch[];
  segments: HighlightSegment[];
  /** הודעת שגיאה בעברית, או null אם הריצה הצליחה. */
  error: string | null;
  /** true אם נעצרנו בגלל יותר מדי התאמות. */
  truncated: boolean;
}

/**
 * מריץ תבנית על טקסט. בלי דגל g מחזיר רק את ההתאמה הראשונה.
 * תבנית לא תקינה או קלט ארוך מדי מחזירים error במקום לזרוק חריגה.
 */
export function runRegex(pattern: string, flags: string, text: string): RegexRunResult {
  const fail = (error: string): RegexRunResult => ({
    matches: [],
    segments: text ? [{ text, highlight: false }] : [],
    error,
    truncated: false,
  });

  if (!pattern) return fail('הזן תבנית (pattern) כדי להתחיל.');
  if (pattern.length > MAX_REGEX_PATTERN) {
    return fail(`התבנית ארוכה מדי (מקסימום ${MAX_REGEX_PATTERN} תווים).`);
  }
  if (text.length > MAX_REGEX_TEXT) {
    return fail(`הטקסט ארוך מדי (מקסימום ${MAX_REGEX_TEXT} תווים) — קצר אותו ונסה שוב.`);
  }
  const cleanFlags = [...new Set(flags.split(''))].filter((f) => 'gimsuy'.includes(f)).join('');

  let regex: RegExp;
  try {
    regex = new RegExp(pattern, cleanFlags.includes('g') ? cleanFlags : cleanFlags + 'g');
  } catch (e) {
    const detail = e instanceof Error ? e.message : String(e);
    return fail(`תבנית לא תקינה: ${detail}`);
  }

  const matches: RegexMatch[] = [];
  let truncated = false;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    matches.push({
      index: match.index,
      text: match[0],
      groups: match.slice(1),
    });
    if (!cleanFlags.includes('g')) break;
    if (matches.length >= MAX_MATCHES) {
      truncated = true;
      break;
    }
    // התאמה ריקה לא מקדמת את lastIndex — מתקדמים ידנית כדי לא להיתקע
    if (match[0].length === 0) regex.lastIndex++;
    if (regex.lastIndex > text.length) break;
  }

  return { matches, segments: buildSegments(text, matches), error: null, truncated };
}

/** בונה מקטעי הדגשה מהתאמות לא־חופפות, לפי סדר הופעתן. */
export function buildSegments(text: string, matches: RegexMatch[]): HighlightSegment[] {
  const segments: HighlightSegment[] = [];
  let cursor = 0;
  for (const m of matches) {
    if (m.index < cursor) continue; // הגנה מפני חפיפה
    if (m.index > cursor) segments.push({ text: text.slice(cursor, m.index), highlight: false });
    if (m.text.length > 0) segments.push({ text: m.text, highlight: true });
    cursor = m.index + m.text.length;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor), highlight: false });
  return segments;
}

export interface RegexExample {
  title: string;
  pattern: string;
  flags: string;
  sample: string;
  explanation: string;
}

export const REGEX_EXAMPLES: RegexExample[] = [
  {
    title: 'אימייל',
    pattern: '[\\w.+-]+@[\\w-]+\\.[\\w.]+',
    flags: 'g',
    sample: 'כתוב לי ל־yosef@example.com או support@nexus.app, לא לכתובת שגויה@',
    explanation: 'שם משתמש, @, דומיין וסיומת. בדיקה בסיסית בלבד — לא כל אימייל תקין יעבור ולא כל מה שעובר הוא אימייל אמיתי.',
  },
  {
    title: 'כתובת IPv4',
    pattern: '\\b(?:\\d{1,3}\\.){3}\\d{1,3}\\b',
    flags: 'g',
    sample: 'הראוטר ב־192.168.1.1, המחשב ב־10.0.0.5, וזה לא IP: 999.1.2',
    explanation: 'ארבעה מספרים מופרדים בנקודות. שים לב: התבנית לא בודקת שכל מספר קטן מ־256.',
  },
  {
    title: 'טלפון ישראלי',
    pattern: '05\\d-?\\d{7}',
    flags: 'g',
    sample: 'התקשר ל־050-1234567 או 0521234567, לא ל־03-1234567',
    explanation: 'נייד ישראלי: מתחיל ב־05, ספרה נוספת, מקף אופציונלי ושבע ספרות.',
  },
  {
    title: 'URL',
    pattern: 'https?://[\\w.-]+(?:/[\\w./-]*)?',
    flags: 'g',
    sample: 'ראה https://angular.dev/guide וגם http://example.com, אבל לא www.example.com',
    explanation: 'http או https, אחריהם דומיין ונתיב אופציונלי.',
  },
  {
    title: 'קבוצות לכידה: תאריך',
    pattern: '(\\d{2})/(\\d{2})/(\\d{4})',
    flags: 'g',
    sample: 'נולדתי ב־03/05/2000 והיום 20/12/2026',
    explanation: 'כל סוגריים הם קבוצת לכידה: יום, חודש, שנה — אפשר לראות אותן ברשימת ההתאמות.',
  },
];

export const REGEX_CHEAT_SHEET: { token: string; meaning: string }[] = [
  { token: '.', meaning: 'כל תו חוץ משורה חדשה' },
  { token: '*', meaning: 'אפס פעמים או יותר מהתו הקודם' },
  { token: '+', meaning: 'פעם אחת או יותר מהתו הקודם' },
  { token: '?', meaning: 'אפס או פעם אחת (אופציונלי)' },
  { token: '{2,4}', meaning: 'בין 2 ל־4 חזרות' },
  { token: '[abc]', meaning: 'תו אחד מתוך הקבוצה' },
  { token: '[^abc]', meaning: 'תו אחד שאינו בקבוצה' },
  { token: '^', meaning: 'תחילת שורה/טקסט' },
  { token: '$', meaning: 'סוף שורה/טקסט' },
  { token: '\\d', meaning: 'ספרה (0–9)' },
  { token: '\\w', meaning: 'אות, ספרה או קו תחתון' },
  { token: '\\s', meaning: 'רווח, טאב או שורה חדשה' },
  { token: '(...)', meaning: 'קבוצת לכידה' },
  { token: 'a|b', meaning: 'a או b' },
  { token: '\\.', meaning: 'נקודה ממש (בריחה עם לוכסן)' },
];
