/**
 * ממירים של Toolbox — לוגיקה טהורה בלי תלות ב־Angular:
 * בסיסי ספירה (עם BigInt), פעולות ביטים ויחידות נתונים.
 */

export type Base = 2 | 8 | 10 | 16;

export const BASES: { base: Base; label: string; english: string }[] = [
  { base: 10, label: 'עשרוני', english: 'Decimal' },
  { base: 2, label: 'בינארי', english: 'Binary' },
  { base: 8, label: 'אוקטלי', english: 'Octal' },
  { base: 16, label: 'הקסדצימלי', english: 'Hex' },
];

const DIGITS = '0123456789abcdef';

/**
 * מפרסר מספר שלם בבסיס נתון ל־BigInt, או מחזיר null על קלט לא תקין.
 * תומך בסימן מינוס ובקידומות 0b / 0o / 0x כשהן תואמות את הבסיס.
 */
export function parseInBase(input: string, base: Base): bigint | null {
  let raw = input.trim().toLowerCase().replace(/[\s_]/g, '');
  if (!raw) return null;
  let sign = 1n;
  if (raw.startsWith('-') || raw.startsWith('+')) {
    sign = raw.startsWith('-') ? -1n : 1n;
    raw = raw.slice(1);
  }
  const prefixes: Record<Base, string> = { 2: '0b', 8: '0o', 10: '', 16: '0x' };
  const prefix = prefixes[base];
  if (prefix && raw.startsWith(prefix)) raw = raw.slice(2);
  if (!raw) return null;

  const bigBase = BigInt(base);
  let value = 0n;
  for (const ch of raw) {
    const digit = DIGITS.indexOf(ch);
    if (digit < 0 || digit >= base) return null;
    value = value * bigBase + BigInt(digit);
  }
  return sign * value;
}

export interface BaseConversion {
  value: bigint;
  decimal: string;
  binary: string;
  octal: string;
  hex: string;
}

/** ממיר קלט בבסיס נתון לכל ארבעת הבסיסים. null על קלט לא תקין. */
export function convertBase(input: string, base: Base): BaseConversion | null {
  const value = parseInBase(input, base);
  if (value === null) return null;
  return {
    value,
    decimal: value.toString(10),
    binary: value.toString(2),
    octal: value.toString(8),
    hex: value.toString(16).toUpperCase(),
  };
}

// --- פעולות ביטים ---

export type BitOp = 'AND' | 'OR' | 'XOR' | 'NOT' | 'SHL' | 'SHR';

export const BIT_OPS: { op: BitOp; label: string; symbol: string; needsSecond: boolean }[] = [
  { op: 'AND', label: 'AND — גם וגם', symbol: '&', needsSecond: true },
  { op: 'OR', label: 'OR — או', symbol: '|', needsSecond: true },
  { op: 'XOR', label: 'XOR — שונה', symbol: '^', needsSecond: true },
  { op: 'NOT', label: 'NOT — היפוך', symbol: '~', needsSecond: false },
  { op: 'SHL', label: 'הזזה שמאלה', symbol: '<<', needsSecond: true },
  { op: 'SHR', label: 'הזזה ימינה', symbol: '>>', needsSecond: true },
];

export interface BitwiseResult {
  result: bigint;
  /** ייצוגים בינאריים מיושרים לאותו רוחב, להשוואה עין־בעין. */
  aBinary: string;
  bBinary: string | null;
  resultBinary: string;
  width: number;
  explanation: string;
}

const OP_EXPLANATIONS: Record<BitOp, string> = {
  AND: 'בכל עמודה, התוצאה היא 1 רק אם שני הביטים הם 1. שימושי לבדיקת דגל (mask) ולחילוץ ביטים.',
  OR: 'בכל עמודה, התוצאה היא 1 אם לפחות אחד מהביטים הוא 1. שימושי להדלקת דגלים.',
  XOR: 'בכל עמודה, התוצאה היא 1 אם הביטים שונים. שימושי להיפוך דגל ולבדיקת שינוי.',
  NOT: 'כל ביט מתהפך: 0 הופך ל־1 ולהפך, בתוך הרוחב שנבחר. לכן חשוב לדעת כמה ביטים יש למספר.',
  SHL: 'כל הביטים זזים שמאלה; מימין נכנסים אפסים. הזזה אחת שמאלה = כפל ב־2.',
  SHR: 'כל הביטים זזים ימינה; הביטים שנופלים מימין הולכים לאיבוד. הזזה אחת ימינה = חילוק ב־2 (מעוגל למטה).',
};

/**
 * פעולת ביטים על מספרים אי־שליליים.
 * NOT מחושב בתוך width ביטים; בהזזות, b הוא כמות ההזזה (0–63).
 * מחזיר null על קלט לא תקין.
 */
export function bitwise(
  a: bigint,
  b: bigint,
  op: BitOp,
  width = 8,
): BitwiseResult | null {
  if (a < 0n || b < 0n) return null;
  if (!Number.isInteger(width) || width < 1 || width > 64) return null;
  if ((op === 'SHL' || op === 'SHR') && b > 63n) return null;

  let result: bigint;
  switch (op) {
    case 'AND': result = a & b; break;
    case 'OR': result = a | b; break;
    case 'XOR': result = a ^ b; break;
    case 'NOT': result = (~a) & ((1n << BigInt(width)) - 1n); break;
    case 'SHL': result = a << b; break;
    case 'SHR': result = a >> b; break;
  }

  const displayWidth = Math.max(
    width,
    a.toString(2).length,
    op === 'SHL' || op === 'SHR' ? 0 : b.toString(2).length,
    result.toString(2).length,
  );
  const pad = (v: bigint) => v.toString(2).padStart(displayWidth, '0');

  return {
    result,
    aBinary: pad(a),
    bBinary: op === 'AND' || op === 'OR' || op === 'XOR' ? pad(b) : null,
    resultBinary: pad(result),
    width: displayWidth,
    explanation: OP_EXPLANATIONS[op],
  };
}

// --- יחידות נתונים ---

export type DataUnit = 'bit' | 'byte' | 'KB' | 'MB' | 'GB' | 'TB';
export type UnitSystem = 'decimal' | 'binary';

export const DATA_UNITS: DataUnit[] = ['bit', 'byte', 'KB', 'MB', 'GB', 'TB'];

/** כמה בתים יש ביחידה אחת, לפי שיטה: עשרונית (1000) או בינארית (1024). */
function bytesPerUnit(unit: DataUnit, system: UnitSystem): number {
  const step = system === 'decimal' ? 1000 : 1024;
  switch (unit) {
    case 'bit': return 1 / 8;
    case 'byte': return 1;
    case 'KB': return step;
    case 'MB': return step ** 2;
    case 'GB': return step ** 3;
    case 'TB': return step ** 4;
  }
}

/** תווית יחידה לפי שיטה: בבינארית מדייקים KiB/MiB כדי לא לבלבל עם KB/MB. */
export function unitLabel(unit: DataUnit, system: UnitSystem): string {
  if (system === 'binary' && unit !== 'bit' && unit !== 'byte') {
    return unit.replace('B', 'iB');
  }
  return unit;
}

export interface UnitRow {
  unit: DataUnit;
  label: string;
  value: number;
}

/**
 * ממיר ערך ביחידה נתונה לכל היחידות, בשיטה שנבחרה.
 * מחזיר null על ערך לא תקין (לא מספר, שלילי או אינסופי).
 */
export function convertDataUnits(
  value: number,
  from: DataUnit,
  system: UnitSystem,
): UnitRow[] | null {
  if (!Number.isFinite(value) || value < 0) return null;
  const bytes = value * bytesPerUnit(from, system);
  return DATA_UNITS.map((unit) => ({
    unit,
    label: unitLabel(unit, system),
    value: bytes / bytesPerUnit(unit, system),
  }));
}

/** עיצוב מספר לתצוגה: עד 6 ספרות משמעותיות, בלי אפסים מיותרים. */
export function formatAmount(value: number): string {
  if (value === 0) return '0';
  if (Number.isInteger(value) && Math.abs(value) < 1e15) {
    return value.toLocaleString('en-US');
  }
  const rounded = Number(value.toPrecision(6));
  return rounded.toLocaleString('en-US', { maximumFractionDigits: 6 });
}
