/**
 * מחולל סיסמאות מקומי של Toolbox.
 *
 * אבטחה: האקראיות מגיעה מ־crypto.getRandomValues בלבד (לא Math.random),
 * עם דגימת דחייה (rejection sampling) כדי שלא יהיה הטיית מודולו.
 * הסיסמה שנוצרת לא נשמרת בשום מקום ולא נשלחת לשום שרת — הכול במכשיר.
 * ה־RNG ניתן להזרקה כדי שהבדיקות יהיו דטרמיניסטיות.
 */

/** מחזיר מספר שלם אחיד ב־[0, maxExclusive). */
export type Rng = (maxExclusive: number) => number;

export const cryptoRng: Rng = (maxExclusive: number): number => {
  if (maxExclusive <= 0) throw new Error('maxExclusive חייב להיות חיובי');
  const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  let value: number;
  do {
    crypto.getRandomValues(buf);
    value = buf[0];
  } while (value >= limit);
  return value % maxExclusive;
};

const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{};:,.?';
/** תווים שקל לבלבל ביניהם בקריאה/הקלדה. */
const AMBIGUOUS = '0O1lI';

export interface PasswordOptions {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
  excludeAmbiguous: boolean;
}

export interface GeneratedSecret {
  password: string;
  /** אנטרופיה משוערת בביטים. */
  entropyBits: number;
  strength: string;
}

export function strengthLabel(entropyBits: number): string {
  if (entropyBits < 40) return 'חלשה';
  if (entropyBits < 60) return 'בינונית';
  if (entropyBits < 80) return 'חזקה';
  if (entropyBits < 100) return 'חזקה מאוד';
  return 'מצוינת';
}

function selectedPools(options: PasswordOptions): string[] {
  const strip = (pool: string) =>
    options.excludeAmbiguous
      ? [...pool].filter((c) => !AMBIGUOUS.includes(c)).join('')
      : pool;
  const pools: string[] = [];
  if (options.lower) pools.push(strip(LOWER));
  if (options.upper) pools.push(strip(UPPER));
  if (options.digits) pools.push(strip(DIGITS));
  if (options.symbols) pools.push(strip(SYMBOLS));
  return pools.filter((p) => p.length > 0);
}

/**
 * יוצר סיסמה באורך המבוקש. מבטיח לפחות תו אחד מכל קבוצה שנבחרה,
 * ואז מערבב (Fisher–Yates) כדי שהמיקומים לא יהיו צפויים.
 * זורק Error על אפשרויות לא תקינות (אורך מחוץ ל־4–64, או אף קבוצה).
 */
export function generatePassword(
  options: PasswordOptions,
  rng: Rng = cryptoRng,
): GeneratedSecret {
  const pools = selectedPools(options);
  if (pools.length === 0) throw new Error('בחר לפחות קבוצת תווים אחת.');
  if (!Number.isInteger(options.length) || options.length < 4 || options.length > 64) {
    throw new Error('אורך הסיסמה חייב להיות בין 4 ל־64.');
  }
  if (options.length < pools.length) {
    throw new Error('האורך קצר ממספר קבוצות התווים שנבחרו.');
  }

  const all = pools.join('');
  const chars: string[] = pools.map((pool) => pool[rng(pool.length)]);
  while (chars.length < options.length) chars.push(all[rng(all.length)]);
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rng(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }

  const entropyBits = Math.round(options.length * Math.log2(all.length));
  return { password: chars.join(''), entropyBits, strength: strengthLabel(entropyBits) };
}

/** רשימת מילים ל־Passphrase — מילים קצרות וברורות באנגלית (80 מילים). */
export const PASSPHRASE_WORDS: string[] = [
  'apple', 'river', 'tiger', 'cloud', 'stone', 'garden', 'rocket', 'piano',
  'forest', 'ocean', 'bridge', 'candle', 'desert', 'eagle', 'falcon', 'guitar',
  'harbor', 'island', 'jungle', 'kitten', 'lemon', 'mountain', 'needle', 'orange',
  'penguin', 'quartz', 'rabbit', 'sunset', 'turtle', 'umbrella', 'valley', 'window',
  'yellow', 'zebra', 'anchor', 'basket', 'camera', 'diamond', 'engine', 'feather',
  'glacier', 'hammer', 'ivory', 'jacket', 'koala', 'ladder', 'mirror', 'notebook',
  'octopus', 'palace', 'quiver', 'rainbow', 'saddle', 'temple', 'unicorn', 'violet',
  'walnut', 'yonder', 'zephyr', 'breeze', 'cobalt', 'dolphin', 'ember', 'fossil',
  'garnet', 'horizon', 'inkwell', 'jasper', 'kindle', 'lagoon', 'magnet', 'nectar',
  'onyx', 'pepper', 'quilt', 'ridge', 'sapphire', 'tundra', 'uplift', 'velvet',
];

/**
 * יוצר Passphrase מ־4–6 מילים. האנטרופיה: מספר מילים × log2(גודל הרשימה).
 */
export function generatePassphrase(
  wordCount: number,
  separator: string,
  rng: Rng = cryptoRng,
): GeneratedSecret {
  if (!Number.isInteger(wordCount) || wordCount < 4 || wordCount > 6) {
    throw new Error('מספר המילים חייב להיות בין 4 ל־6.');
  }
  const words = Array.from(
    { length: wordCount },
    () => PASSPHRASE_WORDS[rng(PASSPHRASE_WORDS.length)],
  );
  const entropyBits = Math.round(wordCount * Math.log2(PASSPHRASE_WORDS.length));
  return {
    password: words.join(separator),
    entropyBits,
    strength: strengthLabel(entropyBits),
  };
}
