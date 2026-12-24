# NEXUS כ־PWA להתקנה מהדפדפן

המשתמש בחר (24 בדצמבר 2026) להתקין את NEXUS מהדפדפן כמו BRAINTRAINER,
במקום הרצה נייטיבית עם Android Studio. האימות הנייטיבי של SQLite נשאר
פתוח לאופציה עתידית.

## מה נוסף

- `public/manifest.webmanifest` — עברית RTL, standalone, theme `#0b1020`,
  אייקונים 192/512 + maskable, נתיבים יחסיים (עובד גם תחת `/nexus/`).
- `public/sw.js` — service worker עם cache מגרסה `nexus-v1`, ניווט
  network-first עם fallback למעטפת, נכסים cache-first, scope יחסי.
  **להעלות גרסת cache בכל שינוי שנשלח.**
- `scripts/generate-assets.mjs` — מייצר אייקוני PNG ב־Node טהור בלי
  תלויות (ה־PNG לא נכנסים לריפו; `npm run generate-assets`).
- `scripts/build-pwa.mjs` — `npm run build:pwa`: אייקונים + בניית
  production עם `--base-href /nexus/` (ניתן לשנות ב־`NEXUS_BASE_HREF`),
  `404.html` כ־SPA fallback ו־`.nojekyll`. פלט: `dist/nexus/browser`.
- `src/app/core/pwa.service.ts` — רישום SW + `beforeinstallprompt`;
  no-op בנייטיב. כרטיס התקנה בבית כשהדפדפן מציע התקנה.
- נתונים בדפדפן: localStorage (מתויג בכנות במסך הבית, כפי שהיה),
  גיבוי/שחזור JSON קיים. מחיקת נתוני אתר בכרום מוחקת התקדמות;
  מחיקת היסטוריית גלישה בלבד לא.

## אירוח — החסם

הריפו `YOSEFEZRA/nexus` פרטי. GitHub Pages מריפו פרטי דורש תוכנית
בתשלום; בתוכנית חינמית Pages עובד רק מריפו ציבורי. לחיבור Muse גם
אין הרשאת workflows, אז את `.github/workflows/deploy-pwa.yml` המשתמש
מוסיף ידנית בממשק GitHub (כמו ב־BRAINTRAINER).

אפשרויות:
1. להפוך את `nexus` לציבורי + Pages (הקוד גלוי לכולם; הנתונים נשארים
   בטלפון) — כתובת `https://yosefezra.github.io/nexus/`.
2. ריפו ציבורי חדש (למשל `nexus-pwa`) שהמשתמש יוצר, ודוחפים אליו את
   הקוד — הריפו הפרטי נשאר פרטי, אבל יש שני ריפוז לתחזק.
3. אירוח HTTPS סטטי חינמי אחר (דורש חשבון נוסף).

אחרי שה־workflow בריפו: Settings ← Pages ← Source: **GitHub Actions**,
ואז Actions ← Deploy PWA to GitHub Pages ← Run workflow. כל push
ל־main מפרס אוטומטית משם והלאה.
