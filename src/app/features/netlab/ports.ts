/**
 * מאגר פורטים נפוצים + יצירת חידון פורטים/פרוטוקולים.
 * לוגיקה טהורה בלי תלות ב־Angular, כדי שאפשר יהיה לבדוק אותה ביחידה.
 */

export interface PortEntry {
  service: string;
  /** הפורט הראשי (למיון/בדיקות). */
  port: number;
  /** איך הפורט מוצג למשתמש, למשל "67/68" ב־DHCP. */
  portLabel: string;
  protocol: 'TCP' | 'UDP' | 'TCP/UDP';
  description: string;
}

export const PORTS: PortEntry[] = [
  { service: 'HTTP', port: 80, portLabel: '80', protocol: 'TCP', description: 'גלישה באתרים בלי הצפנה' },
  { service: 'HTTPS', port: 443, portLabel: '443', protocol: 'TCP', description: 'גלישה מאובטחת ומוצפנת (TLS)' },
  { service: 'DNS', port: 53, portLabel: '53', protocol: 'TCP/UDP', description: 'תרגום שמות דומיין לכתובות IP' },
  { service: 'DHCP', port: 67, portLabel: '67/68', protocol: 'UDP', description: 'חלוקת כתובות IP אוטומטית ברשת המקומית' },
  { service: 'SSH', port: 22, portLabel: '22', protocol: 'TCP', description: 'גישה מרחוק מאובטחת לשרתים' },
  { service: 'FTP', port: 21, portLabel: '21', protocol: 'TCP', description: 'העברת קבצים (פרוטוקול ישן, בלי הצפנה)' },
  { service: 'SMTP', port: 25, portLabel: '25', protocol: 'TCP', description: 'שליחת דואר אלקטרוני בין שרתים' },
  { service: 'POP3', port: 110, portLabel: '110', protocol: 'TCP', description: 'הורדת דואר מהשרת למכשיר' },
  { service: 'IMAP', port: 143, portLabel: '143', protocol: 'TCP', description: 'קריאת דואר שנשאר מסונכרן על השרת' },
  { service: 'RDP', port: 3389, portLabel: '3389', protocol: 'TCP', description: 'שולחן עבודה מרוחק של Windows' },
  { service: 'SMB', port: 445, portLabel: '445', protocol: 'TCP', description: 'שיתוף קבצים ומדפסות ברשת Windows' },
  { service: 'MySQL', port: 3306, portLabel: '3306', protocol: 'TCP', description: 'מסד הנתונים MySQL / MariaDB' },
  { service: 'PostgreSQL', port: 5432, portLabel: '5432', protocol: 'TCP', description: 'מסד הנתונים PostgreSQL' },
  { service: 'Redis', port: 6379, portLabel: '6379', protocol: 'TCP', description: 'מטמון ומסד נתונים בזיכרון Redis' },
  { service: 'Telnet', port: 23, portLabel: '23', protocol: 'TCP', description: 'גישה מרחוק ישנה בלי הצפנה — הוחלפה ב־SSH' },
  { service: 'SNMP', port: 161, portLabel: '161', protocol: 'UDP', description: 'ניטור וניהול ציוד רשת' },
  { service: 'LDAP', port: 389, portLabel: '389', protocol: 'TCP/UDP', description: 'שירות ספרייה — משתמשים והרשאות (Active Directory)' },
  { service: 'Kerberos', port: 88, portLabel: '88', protocol: 'TCP/UDP', description: 'אימות זהות ברשתות ארגוניות' },
  { service: 'NTP', port: 123, portLabel: '123', protocol: 'UDP', description: 'סנכרון שעונים ברשת' },
  { service: 'TFTP', port: 69, portLabel: '69', protocol: 'UDP', description: 'העברת קבצים פשוטה, למשל עדכון קושחה לציוד רשת' },
];

export type PortQuestionDirection = 'service-to-port' | 'port-to-service';

export interface PortQuestion {
  direction: PortQuestionDirection;
  entry: PortEntry;
  question: string;
  choices: string[];
  correctIndex: number;
  explanation: string;
}

export interface PortsQuizResult {
  score: number;
  total: number;
  percent: number;
}

/** ערבוב Fisher–Yates עם RNG ניתן להזרקה (לבדיקות דטרמיניסטיות). */
export function shuffle<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * בונה חידון: שאלות בשני הכיוונים (שירות→פורט ופורט→שירות),
 * 4 אפשרויות בכל שאלה, בלי חזרה על אותו שירות.
 */
export function generatePortsQuiz(
  count = 10,
  rng: () => number = Math.random,
): PortQuestion[] {
  const picked = shuffle(PORTS, rng).slice(0, Math.min(count, PORTS.length));
  return picked.map((entry) => {
    const direction: PortQuestionDirection =
      rng() < 0.5 ? 'service-to-port' : 'port-to-service';
    const distractors = shuffle(
      PORTS.filter((p) => p.service !== entry.service),
      rng,
    ).slice(0, 3);
    const correct =
      direction === 'service-to-port' ? entry.portLabel : entry.service;
    const wrong = distractors.map((p) =>
      direction === 'service-to-port' ? p.portLabel : p.service,
    );
    const choices = shuffle([correct, ...wrong], rng);
    return {
      direction,
      entry,
      question:
        direction === 'service-to-port'
          ? `באיזה פורט עובד בדרך כלל שירות ${entry.service}?`
          : `איזה שירות עובד בדרך כלל בפורט ${entry.portLabel}?`,
      choices,
      correctIndex: choices.indexOf(correct),
      explanation: `${entry.service} — פורט ${entry.portLabel} (${entry.protocol}): ${entry.description}.`,
    };
  });
}

export function scorePortsQuiz(
  questions: PortQuestion[],
  answers: (number | null)[],
): PortsQuizResult {
  const total = questions.length;
  const score = questions.reduce(
    (sum, q, i) => sum + (answers[i] === q.correctIndex ? 1 : 0),
    0,
  );
  return { score, total, percent: total === 0 ? 0 : Math.round((score / total) * 100) };
}
