/**
 * Builds the installable PWA for static HTTPS hosting (GitHub Pages).
 *
 *   npm run build:pwa                 # base href /nexus/ (project Pages)
 *   NEXUS_BASE_HREF=/ npm run build:pwa   # domain root / local serve
 *
 * Steps: generate icons, production build with the base href, then add the
 * SPA fallback (404.html) and .nojekyll that GitHub Pages needs.
 * Output: dist/nexus/browser — the same folder Capacitor uses, so run a
 * plain `npm run build` before `npx cap sync` for the native app.
 */
import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const baseHref = process.env.NEXUS_BASE_HREF ?? '/nexus/';
const outDir = join(root, 'dist/nexus/browser');

execFileSync(process.execPath, [join(root, 'scripts/generate-assets.mjs')], {
  cwd: root,
  stdio: 'inherit',
});

const ng = join(root, 'node_modules/@angular/cli/bin/ng.js');
execFileSync(process.execPath, [ng, 'build', '--base-href', baseHref], {
  cwd: root,
  stdio: 'inherit',
});

copyFileSync(join(outDir, 'index.html'), join(outDir, '404.html'));
writeFileSync(join(outDir, '.nojekyll'), '');

for (const required of ['index.html', '404.html', 'manifest.webmanifest', 'sw.js', 'icons/icon-512.png']) {
  if (!existsSync(join(outDir, required))) {
    throw new Error(`PWA build is missing ${required}`);
  }
}
console.log(`PWA built for base href ${baseHref} -> dist/nexus/browser`);
