/**
 * סימולטור "מה קורה כשמקלידים כתובת בדפדפן".
 * סימולציה לימודית בלבד: אין כאן שאילתת DNS אמיתית (האפליקציה Offline-first),
 * וכתובת ה־IP מדומה ודטרמיניסטית מתוך הדומיין, מתוך טווחי התיעוד
 * (TEST-NET) ששמורים בדיוק לדוגמאות כאלה.
 */

export interface DnsStep {
  id: string;
  title: string;
  actor: string;
  detail: string;
  /** שורת בקשה/תשובה להצגה ב־mono, אם יש. */
  wire?: string;
}

/** מנרמל קלט משתמש לדומיין תקין, או מחזיר null. */
export function normalizeDomain(input: string): string | null {
  let host = input.trim().toLowerCase();
  host = host.replace(/^https?:\/\//, '');
  host = host.split(/[/?#:]/)[0];
  host = host.replace(/\.$/, '');
  if (!host || host.length > 253) return null;
  const labels = host.split('.');
  if (labels.length < 2) return null;
  for (const label of labels) {
    if (!/^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/.test(label)) return null;
  }
  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,}$/.test(tld)) return null;
  return host;
}

/** IP מדומה וקבוע לכל דומיין, מטווחי TEST-NET לתיעוד (RFC 5737). */
export function fakeIpForDomain(domain: string): string {
  let hash = 0x811c9dc5;
  for (const ch of domain) {
    hash ^= ch.codePointAt(0) ?? 0;
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  const ranges = ['192.0.2', '198.51.100', '203.0.113'];
  const range = ranges[hash % ranges.length];
  const last = 1 + ((hash >>> 8) % 254);
  return `${range}.${last}`;
}

/** בונה את רצף הצעדים המלא: DNS רקורסיבי ואז חיבור לדפדפן. */
export function dnsSteps(domain: string): DnsStep[] {
  const ip = fakeIpForDomain(domain);
  const labels = domain.split('.');
  const tld = labels[labels.length - 1];
  const registrable = labels.slice(-2).join('.');
  return [
    {
      id: 'cache',
      title: 'בדיקת מטמון מקומי',
      actor: 'הדפדפן והמכשיר שלך',
      detail: `לפני כל פנייה לרשת, הדפדפן בודק אם כבר פתר את ${domain} לאחרונה ושמר את התשובה במטמון (וגם בקובץ hosts). בסימולציה שלנו המטמון ריק, אז ממשיכים הלאה.`,
    },
    {
      id: 'resolver',
      title: 'פנייה ל־DNS Resolver',
      actor: 'שרת ה־DNS של ספק האינטרנט (או 8.8.8.8 / 1.1.1.1)',
      detail: `המכשיר שולח שאילתה רקורסיבית אחת: "מה כתובת ה־IP של ${domain}?" ה־resolver מתחייב לעשות את כל העבודה ולהחזיר תשובה סופית.`,
      wire: `QUERY  A  ${domain}  (UDP 53)`,
    },
    {
      id: 'root',
      title: 'שאילתה לשרת Root',
      actor: 'אחד מ־13 שרתי השורש של האינטרנט',
      detail: `ה־resolver מתחיל מלמעלה: שרת ה־root לא מכיר את ${domain}, אבל יודע מי אחראי על סיומת .${tld} ומחזיר הפניה (referral) לשרתי ה־TLD.`,
      wire: `REFERRAL  .${tld}  →  a.gtld-servers.net`,
    },
    {
      id: 'tld',
      title: 'שאילתה לשרת TLD',
      actor: `שרת הסיומת .${tld}`,
      detail: `שרת ה־TLD מכיר את כל הדומיינים הרשומים תחת .${tld}. הוא לא מחזיק את כתובת ה־IP, אלא מפנה לשרת ה־authoritative של ${registrable} — השרת שמחזיק את הרשומות הרשמיות.`,
      wire: `REFERRAL  ${registrable}  →  ns1.${registrable}`,
    },
    {
      id: 'authoritative',
      title: 'שאילתה לשרת Authoritative',
      actor: `ns1.${registrable}`,
      detail: `זה המקור המוסמך: השרת של בעל הדומיין. הוא מחזיר את רשומת ה־A — התרגום הסופי משם לכתובת IP — יחד עם TTL שאומר לכמה זמן מותר לשמור אותה במטמון.`,
      wire: `ANSWER  ${domain}  A  ${ip}  TTL 300`,
    },
    {
      id: 'answer',
      title: 'התשובה חוזרת למכשיר',
      actor: 'ה־Resolver ← הדפדפן',
      detail: `ה־resolver שומר את התשובה במטמון שלו (עד שה־TTL יפוג) ומחזיר אותה למכשיר. עכשיו הדפדפן יודע לאן להתחבר: ${ip}. שים לב — זו כתובת מדומה מהסימולציה, לא תוצאה אמיתית.`,
      wire: `${domain}  →  ${ip}`,
    },
    {
      id: 'tcp',
      title: 'חיבור TCP (לחיצת יד משולשת)',
      actor: `הדפדפן ↔ ${ip}:443`,
      detail: 'לפני ששולחים תוכן, פותחים חיבור TCP אמין לפורט 443 בשלושה צעדים: SYN (אני רוצה להתחבר), SYN-ACK (בסדר, גם אני), ACK (מצוין, מחוברים).',
      wire: 'SYN → SYN-ACK → ACK',
    },
    {
      id: 'tls',
      title: 'הצפנת TLS',
      actor: 'הדפדפן והשרת',
      detail: `הדפדפן מוודא שהשרת באמת מייצג את ${domain} (תעודה חתומה), והשניים מסכימים על מפתחות הצפנה. מכאן הכול מוצפן — זה ההבדל בין HTTP ל־HTTPS.`,
    },
    {
      id: 'http',
      title: 'בקשת HTTP',
      actor: 'הדפדפן ← השרת',
      detail: 'סוף־סוף הבקשה עצמה: הדפדפן מבקש את הדף הראשי, עם כותרות כמו Host ו־User-Agent. השרת עונה עם קוד סטטוס וקובץ ה־HTML.',
      wire: `GET / HTTP/2  Host: ${domain}  →  200 OK`,
    },
    {
      id: 'render',
      title: 'רינדור הדף',
      actor: 'הדפדפן שלך',
      detail: 'הדפדפן מפענח את ה־HTML, מוריד קבצי CSS, JavaScript ותמונות (בדרך כלל על אותו חיבור), ובונה את הדף שאתה רואה. כל התהליך לקח בדרך כלל פחות משנייה.',
    },
  ];
}
