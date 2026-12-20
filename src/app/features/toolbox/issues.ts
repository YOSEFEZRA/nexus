/**
 * יומן תקלות של Toolbox — רשומות תקלה/פתרון עם חיפוש וסינון.
 * נשמר דרך ToolboxService ונכלל בגיבוי ה־JSON.
 */

export type IssueStatus = 'open' | 'resolved';

export interface IssueEntry {
  id: string;
  title: string;
  symptom: string;
  cause: string;
  solution: string;
  tags: string[];
  status: IssueStatus;
  /** ISO — תאריך יצירה. */
  createdAt: string;
  /** ISO — עדכון אחרון. */
  updatedAt: string;
  seeded: boolean;
}

export interface IssueInput {
  title: string;
  symptom: string;
  cause: string;
  solution: string;
  tags: string[];
  status: IssueStatus;
}

/** שלוש דוגמאות לימודיות — אפשר לערוך או למחוק. */
export function seedIssues(now: Date): IssueEntry[] {
  const iso = now.toISOString();
  const seed = (
    id: string,
    title: string,
    symptom: string,
    cause: string,
    solution: string,
    tags: string[],
    status: IssueStatus,
  ): IssueEntry => ({
    id, title, symptom, cause, solution, tags, status,
    createdAt: iso, updatedAt: iso, seeded: true,
  });

  return [
    seed(
      'issue-seed-port',
      'הפורט 4200 תפוס כשמריצים ng serve',
      'השרת נכשל עם "Port 4200 is already in use".',
      'תהליך ng serve קודם עדיין רץ ברקע.',
      'למצוא את התהליך (ss -tlnp | grep :4200 בלינוקס, netstat -ano | findstr :4200 בווינדוס) ולסגור אותו, או להריץ ng serve --port 4201.',
      ['angular', 'terminal'],
      'resolved',
    ),
    seed(
      'issue-seed-cors',
      'שגיאת CORS מהדפדפן ל־API',
      'הקונסול מראה "blocked by CORS policy" והבקשה לא מגיעה לשרת.',
      'השרת לא מחזיר כותרת Access-Control-Allow-Origin למקור של האפליקציה.',
      'להוסיף CORS בצד השרת למקור הפיתוח (http://localhost:4200), או להשתמש ב־proxy של Angular (proxy.conf.json) בפיתוח.',
      ['angular', 'http', 'api'],
      'resolved',
    ),
    seed(
      'issue-seed-dns',
      'אתר לא נטען אבל ping ל־IP עובד',
      'הדפדפן מראה DNS_PROBE_FINISHED_NXDOMAIN, אבל חיבור לכתובת IP ישירה עובד.',
      'בעיית DNS: השם לא מתורגם לכתובת, כנראה מטמון פגום או שרת DNS לא זמין.',
      'לנקות מטמון DNS (ipconfig /flushdns בווינדוס), לבדוק עם nslookup, ולנסות שרת DNS אחר (1.1.1.1).',
      ['network', 'dns'],
      'open',
    ),
  ];
}

/** מפצל מחרוזת תגיות (פסיקים/רווחים) לרשימה נקייה בלי כפילויות. */
export function parseTags(input: string): string[] {
  const tags = input
    .split(/[,\s]+/)
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  return [...new Set(tags)].slice(0, 8);
}

/** חיפוש חופשי + סינון סטטוס/תגית. פתוחות קודם, ואז החדשות ביותר. */
export function filterIssues(
  issues: IssueEntry[],
  query: string,
  status: IssueStatus | '',
  tag: string,
): IssueEntry[] {
  const q = query.trim().toLowerCase();
  return issues
    .filter((i) => !status || i.status === status)
    .filter((i) => !tag || i.tags.includes(tag))
    .filter(
      (i) =>
        !q ||
        i.title.toLowerCase().includes(q) ||
        i.symptom.toLowerCase().includes(q) ||
        i.cause.toLowerCase().includes(q) ||
        i.solution.toLowerCase().includes(q) ||
        i.tags.some((t) => t.includes(q)),
    )
    .sort((a, b) => {
      if (a.status !== b.status) return a.status === 'open' ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
}

export function issueCounts(issues: IssueEntry[]): { open: number; resolved: number } {
  return {
    open: issues.filter((i) => i.status === 'open').length,
    resolved: issues.filter((i) => i.status === 'resolved').length,
  };
}

/** מחזיר הודעת שגיאה בעברית, או null אם הקלט תקין. */
export function validateIssue(input: IssueInput): string | null {
  if (!input.title.trim()) return 'חסרה כותרת לתקלה.';
  if (input.title.trim().length > 100) return 'הכותרת ארוכה מדי (עד 100 תווים).';
  if (!input.symptom.trim()) return 'תאר את התסמין — מה רואים כשהתקלה קורה?';
  if (input.status === 'resolved' && !input.solution.trim()) {
    return 'תקלה שנפתרה צריכה פתרון מתועד — זה כל הרעיון של היומן.';
  }
  return null;
}
