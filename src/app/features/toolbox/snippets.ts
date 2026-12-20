/**
 * קטעי קוד (Snippets) של Toolbox — מאגר seed + סינון/חיפוש/ולידציה.
 * הקטעים האישיים והמועדפים נשמרים דרך ToolboxService.
 */

export interface Snippet {
  id: string;
  title: string;
  language: string;
  category: string;
  code: string;
  explanation: string;
  favorite: boolean;
  seeded: boolean;
}

export const SNIPPET_CATEGORIES = ['Angular', 'TypeScript', 'Git', 'Terminal', 'SQL', 'CSS', 'כללי'];

export function seedSnippets(): Snippet[] {
  const seed = (
    id: string,
    title: string,
    language: string,
    category: string,
    code: string,
    explanation: string,
  ): Snippet => ({ id, title, language, category, code, explanation, favorite: false, seeded: true });

  return [
    seed('snip-angular-component', 'רכיב Angular עצמאי', 'TypeScript', 'Angular',
      "@Component({\n  selector: 'app-example',\n  imports: [FormsModule],\n  templateUrl: './example.html',\n  styleUrl: './example.css',\n})\nexport class Example {\n  readonly count = signal(0);\n}",
      'שלד רכיב Standalone עם Signal — בלי NgModule.'),
    seed('snip-angular-signal', 'Signal + computed', 'TypeScript', 'Angular',
      "readonly price = signal(100);\nreadonly withVat = computed(() => this.price() * 1.18);\n\n// עדכון:\nthis.price.update((p) => p + 10);",
      'computed מתעדכן לבד כש־price משתנה; לא צריך לשמור ערך נגזר ידנית.'),
    seed('snip-angular-http', 'קריאת HTTP עם HttpClient', 'TypeScript', 'Angular',
      "private readonly http = inject(HttpClient);\n\nloadUsers() {\n  return this.http.get<User[]>('/api/users');\n}",
      'מחזיר Observable; נרשמים עם subscribe או async pipe בתבנית.'),
    seed('snip-ts-map-filter', 'map + filter על מערך', 'TypeScript', 'TypeScript',
      "const names = users\n  .filter((u) => u.active)\n  .map((u) => u.name);",
      'מסנן משתמשים פעילים ומחלץ רק את השמות — בלי לשנות את המערך המקורי.'),
    seed('snip-ts-async', 'async/await עם try/catch', 'TypeScript', 'TypeScript',
      "async function load() {\n  try {\n    const res = await fetch('/api/data');\n    if (!res.ok) throw new Error('HTTP ' + res.status);\n    return await res.json();\n  } catch (e) {\n    console.error('טעינה נכשלה', e);\n    return null;\n  }\n}",
      'fetch לא זורק על 404/500 — בודקים res.ok ידנית.'),
    seed('snip-ts-debounce', 'Debounce לפונקציה', 'TypeScript', 'TypeScript',
      "function debounce<T extends (...args: never[]) => void>(fn: T, ms: number) {\n  let timer: ReturnType<typeof setTimeout>;\n  return (...args: Parameters<T>) => {\n    clearTimeout(timer);\n    timer = setTimeout(() => fn(...args), ms);\n  };\n}",
      'מריץ את הפונקציה רק אחרי שהמשתמש הפסיק להקליד — טוב לחיפוש.'),
    seed('snip-git-status', 'בדיקת מצב וקומיט', 'Shell', 'Git',
      'git status\ngit add .\ngit commit -m "describe the change"',
      'שלוש הפקודות הבסיסיות: מה השתנה, מה נכנס לקומיט, והקומיט עצמו.'),
    seed('snip-git-branch', 'ענף חדש ומעבר אליו', 'Shell', 'Git',
      'git switch -c feature/my-change\ngit push -u origin feature/my-change',
      'יוצר ענף, עובר אליו, ודוחף אותו לשרת עם מעקב (upstream).'),
    seed('snip-git-undo', 'ביטול שינוי אחרון (בטוח)', 'Shell', 'Git',
      'git restore <file>        # ביטול שינוי בקובץ\n# או ביטול קומיט בלי למחוק עבודה:\ngit reset --soft HEAD~1',
      'restore מבטל שינוי שלא נכנס לקומיט; reset --soft מחזיר קומיט למצב staged.'),
    seed('snip-git-log', 'היסטוריה קצרה וברורה', 'Shell', 'Git',
      'git log --oneline --graph --decorate -10',
      'עשרת הקומיטים האחרונים, שורה לכל קומיט, עם גרף ענפים.'),
    seed('snip-terminal-find', 'חיפוש טקסט בקבצים', 'Shell', 'Terminal',
      'grep -rn "TODO" src/',
      'מחפש TODO בכל קבצי src, עם מספרי שורות. ב־Windows: findstr /s /n "TODO" src\\*.ts'),
    seed('snip-terminal-ports', 'מי מאזין על פורט', 'Shell', 'Terminal',
      'ss -tlnp | grep :4200\n# Windows:\nnetstat -ano | findstr :4200',
      'בודק איזה תהליך תופס פורט — למשל כש־ng serve אומר שהפורט תפוס.'),
    seed('snip-sql-select', 'SELECT עם JOIN וסינון', 'SQL', 'SQL',
      "SELECT u.name, COUNT(o.id) AS orders\nFROM users u\nLEFT JOIN orders o ON o.user_id = u.id\nWHERE u.active = 1\nGROUP BY u.name\nORDER BY orders DESC;",
      'LEFT JOIN שומר גם משתמשים בלי הזמנות; COUNT סופר לכל משתמש.'),
    seed('snip-sql-upsert', 'INSERT או עדכון אם קיים', 'SQL', 'SQL',
      "INSERT INTO settings (key, value) VALUES ('theme', 'dark')\nON CONFLICT(key) DO UPDATE SET value = excluded.value;",
      'תחביר SQLite/PostgreSQL: אם המפתח כבר קיים — מעדכן במקום להיכשל.'),
    seed('snip-css-flex-center', 'מרכוז עם Flexbox', 'CSS', 'CSS',
      '.center {\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  min-height: 100dvh;\n}',
      'ממרכז תוכן גם אופקית וגם אנכית. dvh מתחשב בסרגל הדפדפן במובייל.'),
    seed('snip-css-grid', 'גריד כרטיסים רספונסיבי', 'CSS', 'CSS',
      '.grid {\n  display: grid;\n  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));\n  gap: 1rem;\n}',
      'כרטיסים שמסתדרים לבד לפי רוחב המסך, בלי media queries.'),
  ];
}

/** חיפוש חופשי + סינון קטגוריה + מועדפים בלבד. מועדפים קודם. */
export function filterSnippets(
  snippets: Snippet[],
  query: string,
  category: string,
  favoritesOnly: boolean,
): Snippet[] {
  const q = query.trim().toLowerCase();
  return snippets
    .filter((s) => !favoritesOnly || s.favorite)
    .filter((s) => !category || s.category === category)
    .filter(
      (s) =>
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.code.toLowerCase().includes(q) ||
        s.explanation.toLowerCase().includes(q) ||
        s.language.toLowerCase().includes(q),
    )
    .sort((a, b) => Number(b.favorite) - Number(a.favorite));
}

export interface SnippetInput {
  title: string;
  language: string;
  category: string;
  code: string;
  explanation: string;
}

/** מחזיר הודעת שגיאה בעברית, או null אם הקלט תקין. */
export function validateSnippet(input: SnippetInput): string | null {
  if (!input.title.trim()) return 'חסרה כותרת לקטע.';
  if (input.title.trim().length > 80) return 'הכותרת ארוכה מדי (עד 80 תווים).';
  if (!input.code.trim()) return 'חסר קוד לקטע.';
  if (input.code.length > 10000) return 'הקוד ארוך מדי (עד 10,000 תווים).';
  return null;
}
