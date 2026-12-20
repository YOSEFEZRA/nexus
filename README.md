# NEXUS – Personal Learning OS

ארגז כלים דיגיטלי אישי לאנדרואיד: אפליקציית למידה **Offline-first** ששומרת את המידע במכשיר,
והופכת אותך לסקרן, לומד ועצמאי יותר — תכנות, רשתות, סייבר, מדע, פסיכולוגיה, דאטה וחשיבה ביקורתית.

> סטטוס: **שלב 2 הושלם** — Academy מלא עם מסלול רשתות אמיתי: כרטיסיות עם חזרות חכמות (SM-2 מפושט),
> מבחן, מילון מושגים וניהול כרטיסיות, בנוסף לשלד שלבים 0–1.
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
npm test           # בדיקות יחידה (Subnetting, תזמון SM-2, ניקוד מבחן, תקינות תוכן)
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
- **NetLab:** מחשבון Subnetting עובד — IP + CIDR → רשת, Broadcast, טווח מארחים, מסיכה, מארחים שמישים,
  עם ולידציה ובדיקות יחידה.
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
- [ ] **שלב 3 – NetLab מלא:** הסבר צעדים ל־Subnetting, חידון פורטים/פרוטוקולים, סימולטור DNS, מילון פקודות.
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
    netlab/        # רשתות (כולל subnet.ts + בדיקות)
    toolbox/       # כלי מפתחים
android/           # פרויקט Android של Capacitor
docs/decisions.md  # יומן החלטות
```
