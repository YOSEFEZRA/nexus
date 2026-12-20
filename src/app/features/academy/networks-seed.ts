import type { Concept, Flashcard, QuizQuestion } from './models';
import { DEFAULT_EASE } from './scheduling';

/** תוכן התחלתי למסלול רשתות. כרטיסיות חדשות מגיעות לחזרה מיד. */
const SEED_CARDS: { q: string; a: string; topic: string }[] = [
  { topic: 'מודלים', q: 'מהן שבע השכבות של מודל OSI, מלמטה למעלה?', a: 'פיזית, קו נתונים (Data Link), רשת, תעבורה (Transport), מושב (Session), הצגה (Presentation), יישום (Application).' },
  { topic: 'מודלים', q: 'איך מודל TCP/IP שונה ממודל OSI?', a: 'ל־TCP/IP ארבע שכבות: גישה לרשת, אינטרנט, תעבורה ויישום. הוא המודל המעשי של האינטרנט; OSI הוא מודל ייחוס תיאורטי בן שבע שכבות.' },
  { topic: 'מודלים', q: 'באיזו שכבת OSI פועל נתב (Router), ובאיזו שכבה פועל מתג (Switch)?', a: 'נתב פועל בשכבת הרשת (3) ומנתב לפי כתובות IP. מתג פועל בשכבת קו הנתונים (2) וממתג לפי כתובות MAC.' },
  { topic: 'כתובות IP', q: 'מהי כתובת IPv4 ומה גודלה?', a: 'כתובת בת 32 ביט, נכתבת כארבעה מספרים עשרוניים מופרדים בנקודות (למשל 192.168.1.10), כל אחד 0–255.' },
  { topic: 'כתובות IP', q: 'מה ההבדל בין כתובת IP ציבורית לפרטית?', a: 'ציבורית ייחודית באינטרנט וניתנת לניתוב גלובלי. פרטית (כמו 192.168.x.x, 10.x.x.x) משמשת בתוך רשת מקומית ואינה מנותבת באינטרנט.' },
  { topic: 'כתובות IP', q: 'מהו Subnet Mask ומה הוא קובע?', a: 'מסיכה שמפרידה את כתובת ה־IP לחלק רשת וחלק מארח. למשל /24 = 255.255.255.0: שלושת האוקטטים הראשונים הם הרשת.' },
  { topic: 'כתובות IP', q: 'כמה כתובות מארחים שמישות יש ברשת /24, ולמה?', a: '254. סך הכול 256 כתובות, פחות כתובת הרשת (הראשונה) וכתובת ה־Broadcast (האחרונה).' },
  { topic: 'כתובות IP', q: 'מהי כתובת Broadcast?', a: 'הכתובת האחרונה בתת־הרשת, ששליחה אליה מגיעה לכל המארחים בתת־הרשת. ב־192.168.1.0/24 זו 192.168.1.255.' },
  { topic: 'כתובות IP', q: 'מהי כתובת ה־Default Gateway?', a: 'כתובת הנתב ברשת המקומית, שאליו שולחים כל תעבורה שיעדה מחוץ לרשת המקומית.' },
  { topic: 'DNS ו־DHCP', q: 'מה התפקיד של DNS?', a: 'לתרגם שמות דומיין (example.com) לכתובות IP, כדי שהדפדפן ידע לאיזה שרת להתחבר.' },
  { topic: 'DNS ו־DHCP', q: 'מה התפקיד של DHCP?', a: 'להקצות אוטומטית למכשיר שמצטרף לרשת כתובת IP, מסיכת רשת, Default Gateway ושרתי DNS — בלי הגדרה ידנית.' },
  { topic: 'DNS ו־DHCP', q: 'אילו ארבעה שלבים יש בתהליך DORA של DHCP?', a: 'Discover (המכשיר מחפש שרת), Offer (השרת מציע כתובת), Request (המכשיר מבקש אותה), Acknowledge (השרת מאשר).' },
  { topic: 'תעבורה', q: 'מה ההבדל המרכזי בין TCP ל־UDP?', a: 'TCP אמין ומסודר: אישורי קבלה, שידור חוזר ובקרת זרימה, על חשבון מהירות. UDP מהיר ופשוט, בלי הבטחת הגעה — מתאים לוידאו, קול ו־DNS.' },
  { topic: 'תעבורה', q: 'מהו לחיצת היד המשולשת (Three-Way Handshake) של TCP?', a: 'SYN מהלקוח, SYN-ACK מהשרת, ACK מהלקוח. כך נפתח חיבור TCP לפני שליחת נתונים.' },
  { topic: 'תעבורה', q: 'מהו פורט (Port) ולמה הוא נחוץ בנוסף לכתובת IP?', a: 'מספר בן 16 ביט שמזהה את התהליך/השירות בתוך המכשיר. ה־IP מגיע למכשיר, הפורט מגיע לאפליקציה הנכונה בתוכו.' },
  { topic: 'פורטים', q: 'אילו פורטים משמשים HTTP ו־HTTPS?', a: 'HTTP בפורט 80, HTTPS בפורט 443.' },
  { topic: 'פורטים', q: 'איזה פורט משמש DNS, ובאיזה פרוטוקול תעבורה בדרך כלל?', a: 'פורט 53, בדרך כלל ב־UDP לשאילתות רגילות (TCP לתשובות גדולות ולהעברות אזור).' },
  { topic: 'פורטים', q: 'אילו פורטים משמשים SSH ו־FTP?', a: 'SSH בפורט 22 (גישה מרוחקת מאובטחת). FTP בפורט 21 לפקודות ו־20 לנתונים במצב פעיל.' },
  { topic: 'שכבת הקו', q: 'מהי כתובת MAC ומה גודלה?', a: 'כתובת פיזית של כרטיס הרשת, 48 ביט, נכתבת בהקסדצימלי (למשל AA:BB:CC:DD:EE:FF). משמשת בתוך הרשת המקומית.' },
  { topic: 'שכבת הקו', q: 'מה עושה פרוטוקול ARP?', a: 'ממפה כתובת IP לכתובת MAC בתוך הרשת המקומית: שואל ב־Broadcast "מי בעל ה־IP הזה?" ומקבל את ה־MAC שלו.' },
  { topic: 'ניתוב ומיתוג', q: 'מה ההבדל בין ניתוב (Routing) למיתוג (Switching)?', a: 'מיתוג מעביר מסגרות בתוך רשת מקומית לפי MAC. ניתוב מעביר מנות בין רשתות שונות לפי IP, בעזרת טבלת ניתוב.' },
  { topic: 'ניתוב ומיתוג', q: 'מהי טבלת ניתוב (Routing Table)?', a: 'טבלה בנתב שממפה רשתות יעד ליעד הבא (Next Hop) ולממשק היציאה. הנתב בוחר את ההתאמה הארוכה ביותר (Longest Prefix Match).' },
  { topic: 'יישומים', q: 'מה ההבדל בין HTTP ל־HTTPS?', a: 'HTTPS הוא HTTP מעל TLS: ההצפנה מגנה על סודיות ושלמות הנתונים ומאמתת את זהות השרת בתעודה. HTTP שולח הכול בטקסט גלוי.' },
  { topic: 'יישומים', q: 'מהו NAT ולמה הוא נחוץ?', a: 'תרגום כתובות רשת: הנתב מתרגם כתובות פרטיות רבות לכתובת ציבורית אחת. כך חוסכים כתובות IPv4 ומסתירים את הרשת הפנימית.' },
  { topic: 'אבחון', q: 'מה בודקת פקודת ping?', a: 'נגישות למארח וזמן תגובה, באמצעות הודעות ICMP Echo Request/Reply.' },
  { topic: 'אבחון', q: 'מה מראה traceroute (או tracert)?', a: 'את המסלול ליעד: כל נתב בדרך (Hop) וזמני התגובה אליו, בעזרת מנות עם TTL הולך וגדל.' },
  { topic: 'אבחון', q: 'מהו TTL במנת IP?', a: 'Time To Live — מונה שיורד בכל נתב. כשהוא מגיע לאפס המנה נזרקת, כדי למנוע לולאות אינסופיות.' },
  { topic: 'כתובות IP', q: 'למה נוצר IPv6 ומה גודל כתובת בו?', a: 'כי כתובות IPv4 (כ־4.3 מיליארד) אזלו. כתובת IPv6 היא 128 ביט, נכתבת בהקסדצימלי עם נקודתיים.' },
];

export function seedCards(now = new Date()): Flashcard[] {
  return SEED_CARDS.map((c, i) => ({
    id: `seed-net-${i + 1}`,
    question: c.q,
    answer: c.a,
    topic: c.topic,
    seeded: true,
    intervalDays: 0,
    ease: DEFAULT_EASE,
    repetitions: 0,
    lapses: 0,
    dueAt: now.toISOString(),
    lastReviewedAt: null,
  }));
}

export const NETWORK_QUIZ: QuizQuestion[] = [
  { id: 'q1', topic: 'מודלים', question: 'באיזו שכבת OSI פועל פרוטוקול IP?', choices: ['שכבת קו הנתונים (2)', 'שכבת הרשת (3)', 'שכבת התעבורה (4)', 'שכבת היישום (7)'], correctIndex: 1, explanation: 'IP הוא פרוטוקול שכבת הרשת: הוא אחראי על כתובות לוגיות וניתוב בין רשתות.' },
  { id: 'q2', topic: 'כתובות IP', question: 'איזו מהכתובות הבאות היא כתובת פרטית?', choices: ['8.8.8.8', '172.217.14.206', '192.168.0.15', '1.1.1.1'], correctIndex: 2, explanation: '192.168.0.0/16 הוא טווח פרטי. האחרות הן כתובות ציבוריות של שירותי DNS/גוגל.' },
  { id: 'q3', topic: 'כתובות IP', question: 'ברשת 10.0.0.0/24, מהי כתובת ה־Broadcast?', choices: ['10.0.0.0', '10.0.0.1', '10.0.0.254', '10.0.0.255'], correctIndex: 3, explanation: 'הכתובת האחרונה בתת־הרשת: כל ביטי המארח דלוקים — 10.0.0.255.' },
  { id: 'q4', topic: 'כתובות IP', question: 'כמה מארחים שמישים יש בתת־רשת /26?', choices: ['62', '64', '126', '30'], correctIndex: 0, explanation: 'נשארו 6 ביטי מארח: 2^6 = 64 כתובות, פחות רשת ו־Broadcast = 62.' },
  { id: 'q5', topic: 'DNS ו־DHCP', question: 'מכשיר חדש התחבר ל־Wi-Fi וקיבל כתובת IP אוטומטית. איזה פרוטוקול עשה זאת?', choices: ['DNS', 'ARP', 'DHCP', 'NAT'], correctIndex: 2, explanation: 'DHCP מקצה כתובת IP, מסיכה, Gateway ושרתי DNS באופן אוטומטי.' },
  { id: 'q6', topic: 'DNS ו־DHCP', question: 'מה קורה כשמקלידים שם דומיין בדפדפן, לפני החיבור לשרת?', choices: ['הדפדפן שולח ping לשרת', 'DNS מתרגם את השם לכתובת IP', 'DHCP מקצה פורט', 'ARP מוצא את ה־MAC של השרת'], correctIndex: 1, explanation: 'קודם צריך כתובת IP: שאילתת DNS מתרגמת את שם הדומיין, ורק אז נפתח חיבור.' },
  { id: 'q7', topic: 'תעבורה', question: 'איזה פרוטוקול מתאים יותר לשיחת וידאו חיה?', choices: ['TCP, כי כל מנה חייבת להגיע', 'UDP, כי מהירות חשובה משלמות', 'ICMP', 'ARP'], correctIndex: 1, explanation: 'בוידאו חי מנה שאבדה עדיף לדלג עליה מאשר לעכב את השידור בשידור חוזר — UDP.' },
  { id: 'q8', topic: 'תעבורה', question: 'מהו הסדר הנכון בלחיצת היד המשולשת של TCP?', choices: ['ACK, SYN, SYN-ACK', 'SYN, ACK, SYN-ACK', 'SYN, SYN-ACK, ACK', 'SYN-ACK, SYN, ACK'], correctIndex: 2, explanation: 'הלקוח שולח SYN, השרת עונה SYN-ACK, הלקוח מאשר ב־ACK.' },
  { id: 'q9', topic: 'פורטים', question: 'שרת מאזין בפורט 443. איזה שירות זה כמעט בוודאות?', choices: ['SSH', 'HTTPS', 'DNS', 'FTP'], correctIndex: 1, explanation: 'פורט 443 הוא הפורט הסטנדרטי של HTTPS.' },
  { id: 'q10', topic: 'שכבת הקו', question: 'למה צריך ARP אם כבר יש כתובת IP של היעד ברשת המקומית?', choices: ['כדי להצפין את התעבורה', 'כדי למצוא את כתובת ה־MAC שמתאימה ל־IP', 'כדי לקבל כתובת IP חדשה', 'כדי לתרגם שם דומיין'], correctIndex: 1, explanation: 'מסגרת Ethernet נשלחת לכתובת MAC. ARP ממפה את ה־IP המקומי ל־MAC המתאים.' },
  { id: 'q11', topic: 'ניתוב ומיתוג', question: 'מחשב שולח מנה לשרת באינטרנט. לאן הוא שולח אותה קודם?', choices: ['ישירות לשרת', 'לשרת ה־DNS', 'ל־Default Gateway', 'ב־Broadcast לכולם'], correctIndex: 2, explanation: 'יעד מחוץ לרשת המקומית נשלח לנתב — ה־Default Gateway — שמנתב הלאה.' },
  { id: 'q12', topic: 'יישומים', question: 'מה NAT מאפשר בבית טיפוסי?', choices: ['הצפנת כל התעבורה', 'מכשירים רבים עם כתובות פרטיות חולקים כתובת ציבורית אחת', 'חיבור בלי נתב', 'האצת ה־Wi-Fi'], correctIndex: 1, explanation: 'הנתב מתרגם את הכתובות הפרטיות של כל המכשירים לכתובת הציבורית היחידה של החיבור.' },
  { id: 'q13', topic: 'אבחון', question: 'ping ל־8.8.8.8 עובד, אבל אתרים לא נטענים לפי שם. מה החשוד הראשון?', choices: ['הכבל מנותק', 'בעיית DNS', 'המסיכה שגויה', 'הפורט חסום'], correctIndex: 1, explanation: 'חיבור IP עובד אבל תרגום שמות נכשל — קלאסי לבעיית DNS.' },
  { id: 'q14', topic: 'אבחון', question: 'איזה כלי מראה את כל הנתבים בדרך ליעד?', choices: ['ping', 'nslookup', 'traceroute', 'ipconfig'], correctIndex: 2, explanation: 'traceroute שולח מנות עם TTL גדל וחושף כל Hop בדרך.' },
];

export const NETWORK_CONCEPTS: Concept[] = [
  { term: 'כתובת IP', english: 'IP Address', definition: 'כתובת לוגית של מכשיר ברשת, שמאפשרת ניתוב מנות אליו בין רשתות.', example: '192.168.1.10' },
  { term: 'כתובת MAC', english: 'MAC Address', definition: 'כתובת פיזית קבועה של כרטיס הרשת, משמשת בתוך הרשת המקומית.', example: 'AA:BB:CC:DD:EE:FF' },
  { term: 'תת־רשת', english: 'Subnet', definition: 'חלוקה לוגית של רשת IP לחלקים קטנים בעזרת מסיכת רשת.', example: '192.168.1.0/24' },
  { term: 'מסיכת רשת', english: 'Subnet Mask', definition: 'מפרידה כתובת IP לחלק רשת וחלק מארח.', example: '255.255.255.0 = /24' },
  { term: 'שער ברירת מחדל', english: 'Default Gateway', definition: 'הנתב שאליו שולחים תעבורה שיעדה מחוץ לרשת המקומית.', example: 'בדרך כלל 192.168.1.1' },
  { term: 'DNS', english: 'Domain Name System', definition: 'מערכת שמתרגמת שמות דומיין לכתובות IP.', example: 'example.com → 93.184.216.34' },
  { term: 'DHCP', english: 'Dynamic Host Configuration Protocol', definition: 'פרוטוקול שמקצה אוטומטית כתובות IP והגדרות רשת למכשירים.', example: 'תהליך DORA' },
  { term: 'TCP', english: 'Transmission Control Protocol', definition: 'פרוטוקול תעבורה אמין ומסודר, עם אישורים ושידור חוזר.', example: 'גלישה, מייל, הורדות' },
  { term: 'UDP', english: 'User Datagram Protocol', definition: 'פרוטוקול תעבורה מהיר ופשוט, בלי הבטחת הגעה.', example: 'וידאו חי, DNS, משחקים' },
  { term: 'פורט', english: 'Port', definition: 'מספר שמזהה שירות/תהליך בתוך מכשיר, בנוסף לכתובת ה־IP.', example: 'HTTPS = 443' },
  { term: 'ARP', english: 'Address Resolution Protocol', definition: 'ממפה כתובת IP לכתובת MAC בתוך הרשת המקומית.', example: '"מי בעל 192.168.1.5?"' },
  { term: 'NAT', english: 'Network Address Translation', definition: 'תרגום כתובות פרטיות לכתובת ציבורית אחת בנתב.', example: 'כל הבית חולק IP ציבורי אחד' },
  { term: 'נתב', english: 'Router', definition: 'מחבר רשתות שונות ומנתב מנות לפי כתובות IP (שכבה 3).', example: 'הנתב הביתי' },
  { term: 'מתג', english: 'Switch', definition: 'מחבר מכשירים בתוך רשת מקומית וממתג לפי כתובות MAC (שכבה 2).', example: 'מתג במשרד' },
  { term: 'חומת אש', english: 'Firewall', definition: 'מסננת תעבורה לפי כללים: מה מותר להיכנס ולצאת מהרשת.', example: 'חסימת פורטים נכנסים' },
  { term: 'רוחב פס / שיהוי', english: 'Bandwidth / Latency', definition: 'רוחב פס = כמה נתונים בשנייה. שיהוי = כמה זמן לוקח למנה להגיע.', example: '100Mbps עם ping של 20ms' },
];
