// usage : node affichage.mjs avant|apres
// Captures de chaque page à trois tailles et mesure du débordement horizontal :
//  - bureau 1280×800
//  - zoom 200 % : fenêtre 1280 px affichée à 200 % = 640 px CSS de large (WCAG 1.4.4)
//  - téléphone 375×812 (iPhone de taille courante)
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { BASE, DIR, STATE } from './commun.mjs';
import { PAGES } from './pages.mjs';

const phase = process.argv[2] || 'avant';
const out = path.join(DIR, '..', 'mesures', phase, 'captures');
fs.mkdirSync(out, { recursive: true });
const TAILLES = [
  { nom: 'bureau', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  { nom: 'zoom200', viewport: { width: 640, height: 400 }, deviceScaleFactor: 2 },
  { nom: 'telephone', viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
];
const browser = await chromium.launch({ channel: 'msedge' });
const res = [];
for (const p of PAGES) for (const t of TAILLES) {
  const ctx = await browser.newContext({ ...(p.connecte === false ? {} : { storageState: STATE }), viewport: t.viewport, deviceScaleFactor: t.deviceScaleFactor, isMobile: t.isMobile, hasTouch: t.hasTouch });
  const page = await ctx.newPage();
  await page.goto(BASE + p.url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  const m = await page.evaluate(() => ({ largeurPage: document.documentElement.scrollWidth, largeurFenetre: document.documentElement.clientWidth }));
  const deborde = m.largeurPage > m.largeurFenetre + 1;
  await page.screenshot({ path: path.join(out, `${p.slug}-${t.nom}.png`), fullPage: false });
  res.push({ page: p.slug, taille: t.nom, ...m, defilementHorizontal: deborde });
  if (deborde) console.log(`DÉBORDEMENT ${p.slug} ${t.nom} : ${m.largeurPage} > ${m.largeurFenetre}`);
  await ctx.close();
}
fs.writeFileSync(path.join(DIR, '..', 'mesures', phase, 'affichage.json'), JSON.stringify(res, null, 2));
console.log(`${res.length} captures, ${res.filter((r) => r.defilementHorizontal).length} avec défilement horizontal`);
await browser.close();
