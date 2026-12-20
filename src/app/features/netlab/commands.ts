/**
 * מילון פקודות רשת ל־Linux ו־Windows.
 * תוכן לימודי בלבד — במיוחד nmap/tcpdump מיועדים לרשת שלך או למעבדת תרגול.
 */

export type CommandOs = 'linux' | 'windows' | 'both';

export interface NetworkCommand {
  name: string;
  os: CommandOs;
  category: string;
  description: string;
  example: string;
  note?: string;
}

export const COMMAND_CATEGORIES = [
  'בדיקת חיבור',
  'DNS',
  'כתובות וממשקים',
  'ניתוב',
  'חיבורים פעילים',
  'גישה מרחוק והעברת קבצים',
  'אבחון מתקדם',
] as const;

export const COMMANDS: NetworkCommand[] = [
  // בדיקת חיבור
  { name: 'ping', os: 'both', category: 'בדיקת חיבור', description: 'בודק אם מארח מגיב ומודד זמן תגובה (ICMP)', example: 'ping 8.8.8.8' },
  { name: 'traceroute', os: 'linux', category: 'בדיקת חיבור', description: 'מראה את כל התחנות (hops) בדרך ליעד ואיפה יש עיכוב', example: 'traceroute example.com' },
  { name: 'tracert', os: 'windows', category: 'בדיקת חיבור', description: 'הגרסה של Windows ל־traceroute: מסלול החבילה ליעד', example: 'tracert example.com' },
  { name: 'curl', os: 'both', category: 'בדיקת חיבור', description: 'שולח בקשת HTTP מהטרמינל — בודק אם אתר/שירות מגיב ומה הוא מחזיר', example: 'curl -I https://example.com' },
  { name: 'wget', os: 'linux', category: 'בדיקת חיבור', description: 'מוריד קובץ מהרשת ישירות מהטרמינל', example: 'wget https://example.com/file.zip' },
  // DNS
  { name: 'nslookup', os: 'both', category: 'DNS', description: 'מתרגם שם דומיין לכתובת IP ושואל איזה שרת DNS ענה', example: 'nslookup example.com' },
  { name: 'dig', os: 'linux', category: 'DNS', description: 'שאילתות DNS מפורטות: רשומות A, MX, TXT ועוד', example: 'dig example.com MX' },
  { name: 'host', os: 'linux', category: 'DNS', description: 'תרגום מהיר ופשוט של שם לכתובת (ולהפך)', example: 'host example.com' },
  { name: 'ipconfig /flushdns', os: 'windows', category: 'DNS', description: 'מנקה את מטמון ה־DNS המקומי כשכתובות "נתקעו" על ערכים ישנים', example: 'ipconfig /flushdns' },
  // כתובות וממשקים
  { name: 'ipconfig', os: 'windows', category: 'כתובות וממשקים', description: 'מציג כתובת IP, מסיכה ושער ברירת מחדל; עם /all גם MAC ושרתי DNS', example: 'ipconfig /all' },
  { name: 'ip addr', os: 'linux', category: 'כתובות וממשקים', description: 'מציג את כל ממשקי הרשת והכתובות שלהם (המחליף המודרני של ifconfig)', example: 'ip addr show' },
  { name: 'ifconfig', os: 'linux', category: 'כתובות וממשקים', description: 'הפקודה הוותיקה להצגת ממשקי רשת וכתובות IP/MAC', example: 'ifconfig' },
  { name: 'hostname', os: 'both', category: 'כתובות וממשקים', description: 'מציג את שם המחשב ברשת', example: 'hostname' },
  { name: 'getmac', os: 'windows', category: 'כתובות וממשקים', description: 'מציג את כתובות ה־MAC של כרטיסי הרשת', example: 'getmac /v' },
  { name: 'arp -a', os: 'both', category: 'כתובות וממשקים', description: 'מציג את טבלת ה־ARP: מיפוי כתובות IP לכתובות MAC ברשת המקומית', example: 'arp -a' },
  // ניתוב
  { name: 'ip route', os: 'linux', category: 'ניתוב', description: 'מציג את טבלת הניתוב — לאן חבילות נשלחות, כולל שער ברירת המחדל', example: 'ip route show' },
  { name: 'route print', os: 'windows', category: 'ניתוב', description: 'טבלת הניתוב של Windows, כולל שער ברירת המחדל', example: 'route print' },
  { name: 'netsh', os: 'windows', category: 'ניתוב', description: 'כלי ניהול רשת מתקדם של Windows: ממשקים, Wi-Fi, חומת אש ועוד', example: 'netsh wlan show interfaces' },
  // חיבורים פעילים
  { name: 'netstat', os: 'both', category: 'חיבורים פעילים', description: 'מציג חיבורי TCP/UDP פעילים ופורטים מאזינים', example: 'netstat -ano' },
  { name: 'ss', os: 'linux', category: 'חיבורים פעילים', description: 'המחליף המהיר של netstat ב־Linux: חיבורים ופורטים מאזינים', example: 'ss -tulpn' },
  // גישה מרחוק והעברת קבצים
  { name: 'ssh', os: 'both', category: 'גישה מרחוק והעברת קבצים', description: 'התחברות מאובטחת לשרת מרוחק (פורט 22)', example: 'ssh user@192.168.1.50' },
  { name: 'scp', os: 'both', category: 'גישה מרחוק והעברת קבצים', description: 'העתקת קבצים מאובטחת אל שרת מרוחק וממנו, מעל SSH', example: 'scp file.txt user@192.168.1.50:/home/user/' },
  // אבחון מתקדם
  {
    name: 'tcpdump',
    os: 'linux',
    category: 'אבחון מתקדם',
    description: 'לוכד חבילות רשת בזמן אמת כדי לראות מה באמת עובר על הקו',
    example: 'sudo tcpdump -i eth0 port 53',
    note: 'לשימוש ברשת שלך או במעבדת תרגול בלבד.',
  },
  {
    name: 'nmap',
    os: 'both',
    category: 'אבחון מתקדם',
    description: 'ממפה מארחים ופורטים פתוחים ברשת — כלי לימודי ובדיקות אבטחה מורשות',
    example: 'nmap 192.168.1.0/24',
    note: 'לסרוק רק רשתות שבבעלותך או שיש לך אישור מפורש לבדוק.',
  },
];

export function osLabel(os: CommandOs): string {
  return os === 'both' ? 'Linux + Windows' : os === 'linux' ? 'Linux' : 'Windows';
}

/** סינון לפי חיפוש חופשי, מערכת הפעלה וקטגוריה. */
export function filterCommands(
  query: string,
  os: CommandOs | '',
  category: string,
): NetworkCommand[] {
  const q = query.trim().toLowerCase();
  return COMMANDS.filter((c) => !os || c.os === os || c.os === 'both')
    .filter((c) => !category || c.category === category)
    .filter(
      (c) =>
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.description.includes(q) ||
        c.example.toLowerCase().includes(q) ||
        c.category.includes(q),
    );
}
