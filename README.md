# NEXUS – Personal Learning OS

ארגז כלים דיגיטלי אישי לאנדרואיד: אפליקציית למידה **Offline-first** ששומרת את המידע במכשיר,
והופכת אותך לסקרן, לומד ועצמאי יותר — תכנות, רשתות, סייבר, מדע, פסיכולוגיה, דאטה וחשיבה ביקורתית.

> סטטוס: **שלב 3 הושלם** — NetLab מלא (Subnetting עם הסבר ותרגול, חידון פורטים,
> סימולטור DNS, מילון פקודות), בנוסף ל־Academy מלא משלב 2 ולשלד שלבים 0–1.
> עדיין אין: SQLite והרצה על מכשיר Android (ראו TODO למטה).

## סטאק

- **Angular 22** (standalone components, Signals, routing) + TypeScript
- **Capacitor 9** לאריזה לאנדרואיד (`appId: com.nexus.learningos`)
- **אחסון מקומי:** `localStorage` מאחורי `StorageService` (בהמשך SQLite — ראו TODO)
- ממשק בעברית, RTL, ערכת נושא כהה, Mobile-first

## הרצה מקומית (דפדפן)

```bash
npm install
npm start          # ng serve → http://localhost:4200
```

## בנייה ובדיקות

```bash
npm run build      # ng build (production) → dist/nexus/browser
npm test           # בדיקות יחידה (Subnetting/תרגול, חידון פורטים, DNS, פקודות, SM-2, תוכן)
```

## Android עם Capacitor

הפרויקט מאותחל עם Capacitor ופלטפורמת Android נוספה לתיקיית `android/`.
כדי לבנות ולהריץ על מכשיר/אמולטור צריך **Android Studio + Android SDK** על המחשב שלך:

```bash
npm run build
npx cap sync android     # מעתיק את הבנייה לתוך פרויקט ה־Android
npx cap open android     # פותח ב־Android Studio → Run על מכשיר/אמולטור
```

> שים לב: השלד נבנה ונבדק בדפדפן. הרצה על טלפון אמיתי עדיין לא בוצעה —
> זה הצעד הבא אצלך עם Android Studio.

## מה כבר עובד

- **מעטפת:** כותרת NEXUS + ניווט תחתון (בית / Academy / NetLab / Toolbox), RTL מלא.
- **בית:** ברכה, כרטיס אתגר יומי עם מספר החזרות של היום, כרטיסי מודולים,
  סטטיסטיקת התקדמות אמיתית מה־Academy (לחזרה היום / בשלות / ציון מבחן מיטבי),
  וייצוא/ייבוא גיבוי JSON (כולל נתוני Academy; הייבוא טוען את האפליקציה מחדש).
- **Academy — מסלול רשתות:** 28 כרטיסיות seed בעברית (מודלי OSI/TCP-IP, כתובות IP ו־Subnetting,
  DNS/DHCP, TCP/UDP, פורטים, MAC/ARP, ניתוב/מיתוג, HTTP/HTTPS, NAT, ping/traceroute),
  מצב לימוד עם חזרות חכמות בסגנון SM-2 (מרווח/ease/מועד חזרה נשמרים), מבחן של 14 שאלות
  עם הסברים ומעקב ניסיונות וציון מיטבי, מילון של 16 מושגים עם חיפוש,
  וניהול כרטיסיות מלא: הוספה/עריכה/מחיקה/חיפוש/סינון לפי נושא + איפוס לתוכן ההתחלתי.
- **NetLab (שלב 3, ארבעה טאבים):**
  - **Subnetting:** מחשבון IP + CIDR → רשת, Broadcast, טווח מארחים, מסיכה, מארחים שמישים,
    ביטי מארח וגודל בלוק — עם ייצוג בינארי צבוע (ביטי רשת מול ביטי מארח) והסבר צעד־אחר־צעד,
    ומצב תרגול: שאלה אקראית עם בדיקת תשובות (רשת/Broadcast/מארחים) ומשוב עם הסבר.
  - **חידון פורטים ופרוטוקולים:** 20 שירותים נפוצים (HTTP, DNS, DHCP, SSH, SMB, מסדי נתונים ועוד),
    10 שאלות רב־ברירה בשני הכיוונים (שירות→פורט ופורט→שירות), משוב מיידי עם הסבר,
    ציון מיטבי ומספר ניסיונות נשמרים דרך `StorageService` ונכללים בגיבוי ה־JSON.
  - **סימולטור DNS:** "מה קורה כשמקלידים כתובת בדפדפן" — 10 צעדים מהמטמון המקומי דרך
    resolver, root, TLD ו־authoritative ועד TCP/TLS/HTTP ורינדור. סימולציה לימודית בלי רשת:
    ה־IP מדומה ודטרמיניסטי מהדומיין, מטווחי התיעוד (TEST-NET).
  - **מילון פקודות רשת:** 24 פקודות Linux ו־Windows ב־7 קטגוריות, עם חיפוש, סינון לפי
    מערכת הפעלה/קטגוריה, דוגמת שימוש, הסבר בעברית וכפתור העתקה (עם fallback ידני).
    פקודות אבחון רגישות (nmap/tcpdump) מסומנות כהקשר לימודי/רשת שלך בלבד.
- **Toolbox:** ממיר בסיסים עובד — עשרוני → בינארי + הקסדצימלי.
- **אחסון:** `src/app/core/storage.service.ts` — שכבת הפשטה אחת לכל הנתונים, עם ייצוא/ייבוא JSON.

## TODO לפי שלבים

- [ ] **SQLite:** להחליף את מימוש ה־`localStorage` ב־`StorageService` בפלאגין SQLite
      (למשל `@capacitor-community/sqlite`) עם הטבלאות: `tracks`, `concepts`, `flashcards`,
      `quiz_questions`, `quiz_attempts`, `commands`, `snippets`, `progress_events`, `settings`.
      הממשק הציבורי של השירות לא משתנה.
- [x] **שלב 2 – Academy מלא:** מסלול רשתות עם תוכן אמיתי, כרטיסיות CRUD, מבחן,
      חזרות חכמות (SM-2 מפושט), מילון מושגים, אתגר יומי מבוסס חזרות.
      מסלולים נוספים (Angular, סייבר…) יתווספו כתוכן seed נוסף.
- [x] **שלב 3 – NetLab מלא:** הסבר צעדים ל־Subnetting + תרגול, חידון פורטים/פרוטוקולים,
      סימולטור DNS, מילון פקודות Linux/Windows.
- [ ] **שלב 4 – Toolbox מלא:** בודק Regex, מחולל סיסמאות מקומי, קטעי קוד ופקודות, יומן תקלות.
- [ ] **שלב 5 – הרחבות:** Analytics, BrainMap, Cyber Escape, Science Lab (חיישנים) ועוד — אחת בכל פעם.
- [ ] **שלב 6 – ליטוש:** אייקון, מסך פתיחה, התראות אתגר יומי, בניית APK/AAB והתקנה קבועה.
- [ ] **Backend (אופציונלי):** סנכרון לשרת רק אם יעלה צורך אמיתי. האפליקציה נשארת Offline-first.

## מבנה הפרויקט

```text
src/app/
  core/            # שירותי ליבה (אחסון/גיבוי)
  features/
    home/          # מסך בית + גיבוי
    academy/       # מסלול רשתות: seed, תזמון SM-2, מבחן, מילון, CRUD (+ בדיקות)
    netlab/        # NetLab: subnet/ports/dns-sim/commands + שירות סטטיסטיקה ובדיקות
    toolbox/       # כלי מפתחים
android/           # פרויקט Android של Capacitor
docs/decisions.md  # יומן החלטות
```
