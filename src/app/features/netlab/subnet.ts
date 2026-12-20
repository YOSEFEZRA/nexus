export interface SubnetResult {
  network: string;
  broadcast: string;
  firstHost: string;
  lastHost: string;
  netmask: string;
  totalHosts: number;
  usableHosts: number;
}

/** ממיר כתובת IPv4 למספר 32־ביט, או מחזיר null אם הכתובת לא תקינה. */
export function parseIpv4(ip: string): number | null {
  const parts = ip.trim().split('.');
  if (parts.length !== 4) return null;
  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet > 255) return null;
    value = value * 256 + octet;
  }
  return value >>> 0;
}

export function ipv4ToString(value: number): string {
  return [24, 16, 8, 0].map((shift) => (value >>> shift) & 0xff).join('.');
}

/**
 * מחשב פרטי רשת מ־IP ו־CIDR (0–32).
 * מחזיר null על קלט לא תקין.
 * הערה: ב־/31 וב־/32 אין טווח מארחים רגיל; first/last מוחזרים ככתובת עצמה/הרשת.
 */
export function calculateSubnet(ip: string, cidr: number): SubnetResult | null {
  const ipValue = parseIpv4(ip);
  if (ipValue === null || !Number.isInteger(cidr) || cidr < 0 || cidr > 32) return null;

  const mask = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
  const network = (ipValue & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const totalHosts = 2 ** (32 - cidr);
  const usableHosts = cidr >= 31 ? totalHosts : totalHosts - 2;

  return {
    network: ipv4ToString(network),
    broadcast: ipv4ToString(broadcast),
    firstHost: ipv4ToString(cidr >= 31 ? network : network + 1),
    lastHost: ipv4ToString(cidr >= 31 ? broadcast : broadcast - 1),
    netmask: ipv4ToString(mask),
    totalHosts,
    usableHosts,
  };
}

/** ביט בודד בייצוג הבינארי, עם סימון אם הוא ביט רשת או ביט מארח. */
export interface BinaryBit {
  bit: '0' | '1';
  isNetwork: boolean;
  /** מפריד אוקטטה לפני הביט הזה (חוץ מהראשון). */
  separatorBefore: boolean;
}

/** 32 הביטים של כתובת, מסומנים לפי אורך הקידומת. */
export function binaryBits(value: number, cidr: number): BinaryBit[] {
  return Array.from({ length: 32 }, (_, i) => ({
    bit: (((value >>> (31 - i)) & 1) === 1 ? '1' : '0') as '0' | '1',
    isNetwork: i < cidr,
    separatorBefore: i > 0 && i % 8 === 0,
  }));
}

/** ייצוג בינארי מקובץ באוקטטות, למשל "11000000.10101000.00000001.00001010". */
export function toBinaryString(value: number): string {
  return [24, 16, 8, 0]
    .map((shift) => ((value >>> shift) & 0xff).toString(2).padStart(8, '0'))
    .join('.');
}

export interface SubnetExplanation {
  result: SubnetResult;
  cidr: number;
  hostBits: number;
  /** גודל הבלוק באוקטטה המעניינת (256 פחות ערך המסיכה בה), או גודל הרשת כולה. */
  blockSize: number;
  /** מספר האוקטטה (1–4) שבה נמצא גבול הרשת/מארח, או null ב־/0,/8,/16,/24,/32. */
  interestingOctet: number | null;
  ipBits: BinaryBit[];
  maskBits: BinaryBit[];
  networkBits: BinaryBit[];
  broadcastBits: BinaryBit[];
  steps: string[];
}

/** הסבר צעד־אחר־צעד של חישוב Subnetting, כולל ייצוג בינארי. */
export function explainSubnet(ip: string, cidr: number): SubnetExplanation | null {
  const result = calculateSubnet(ip, cidr);
  const ipValue = parseIpv4(ip);
  if (!result || ipValue === null) return null;

  const mask = cidr === 0 ? 0 : (0xffffffff << (32 - cidr)) >>> 0;
  const network = (ipValue & mask) >>> 0;
  const broadcast = (network | (~mask >>> 0)) >>> 0;
  const hostBits = 32 - cidr;
  const interestingOctet = cidr % 8 === 0 ? null : Math.floor(cidr / 8) + 1;
  const blockSize =
    interestingOctet === null
      ? result.totalHosts
      : 256 - ((mask >>> (32 - interestingOctet * 8)) & 0xff);

  const steps: string[] = [
    `קידומת /${cidr} אומרת: ${cidr} הביטים הראשונים הם ביטי רשת (זהים לכל המכשירים ברשת), ונשארו ${hostBits} ביטי מארח.`,
    `מסיכת הרשת ${result.netmask} היא ${cidr} אחדים ואז ${hostBits} אפסים בבינארי.`,
    `כתובת הרשת מתקבלת ב־AND בין ה־IP למסיכה: ביטי המארח מתאפסים, ומקבלים ${result.network}. זו הכתובת שמזהה את הרשת עצמה — אי אפשר לתת אותה למכשיר.`,
    `כתובת ה־Broadcast מתקבלת כשממלאים את כל ביטי המארח באחדים: ${result.broadcast}. חבילה שנשלחת אליה מגיעה לכל המכשירים ברשת.`,
  ];
  if (cidr >= 31) {
    steps.push(
      cidr === 32
        ? 'ב־/32 אין ביטי מארח בכלל — זו כתובת של מכשיר יחיד (למשל loopback או קישור נקודה־לנקודה).'
        : 'ב־/31 יש שתי כתובות בלבד, ושתיהן שמישות לקישור נקודה־לנקודה בין שני נתבים (בלי רשת/Broadcast נפרדים).',
    );
  } else {
    steps.push(
      `המארחים השמישים הם כל מה שבין הרשת ל־Broadcast: מ־${result.firstHost} עד ${result.lastHost}.`,
      `סך הכול ${result.totalHosts} כתובות (2 בחזקת ${hostBits} ביטי מארח), מהן ${result.usableHosts} שמישות — מורידים את כתובת הרשת ואת ה־Broadcast.`,
    );
  }
  if (interestingOctet !== null) {
    steps.push(
      `גודל הבלוק באוקטטה ה־${interestingOctet} הוא ${blockSize} (256 פחות ערך המסיכה באוקטטה הזו), ולכן רשתות מתחילות בכפולות של ${blockSize} באוקטטה הזו.`,
    );
  }

  return {
    result,
    cidr,
    hostBits,
    blockSize,
    interestingOctet,
    ipBits: binaryBits(ipValue, cidr),
    maskBits: binaryBits(mask, cidr),
    networkBits: binaryBits(network, cidr),
    broadcastBits: binaryBits(broadcast, cidr),
    steps,
  };
}

export interface SubnetPractice {
  ip: string;
  cidr: number;
  expected: { network: string; broadcast: string; usableHosts: number };
}

const PRACTICE_CIDRS = [24, 24, 25, 26, 26, 27, 28, 29, 30, 22, 20, 16];

/** שאלת תרגול אקראית: IP פרטי + CIDR, עם תשובות צפויות. */
export function randomSubnetPractice(rng: () => number = Math.random): SubnetPractice {
  const cidr = PRACTICE_CIDRS[Math.floor(rng() * PRACTICE_CIDRS.length)];
  const pick = (min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
  const ranges: [number, number, number][] = [
    [192, 168, pick(0, 20)],
    [10, pick(0, 20), pick(0, 50)],
    [172, pick(16, 31), pick(0, 50)],
  ];
  const [a, b, c] = ranges[Math.floor(rng() * ranges.length)];
  const ip = `${a}.${b}.${c}.${pick(2, 250)}`;
  const result = calculateSubnet(ip, cidr);
  // calculateSubnet לא יחזיר null על הקלט שבנינו, אבל שומרים על טיפוס בטוח.
  const safe = result ?? calculateSubnet('192.168.1.10', 24)!;
  return {
    ip,
    cidr,
    expected: {
      network: safe.network,
      broadcast: safe.broadcast,
      usableHosts: safe.usableHosts,
    },
  };
}

export interface SubnetPracticeCheck {
  networkOk: boolean;
  broadcastOk: boolean;
  hostsOk: boolean;
  correctCount: number;
  total: 3;
}

export function checkSubnetPractice(
  practice: SubnetPractice,
  answers: { network: string; broadcast: string; usableHosts: string },
): SubnetPracticeCheck {
  const networkOk = answers.network.trim() === practice.expected.network;
  const broadcastOk = answers.broadcast.trim() === practice.expected.broadcast;
  const hostsOk = Number(answers.usableHosts.trim()) === practice.expected.usableHosts;
  return {
    networkOk,
    broadcastOk,
    hostsOk,
    correctCount: [networkOk, broadcastOk, hostsOk].filter(Boolean).length,
    total: 3,
  };
}
