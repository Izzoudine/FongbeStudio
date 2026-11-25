// usage : node captures-lighthouse.mjs avant|apres
// Capture d'écran du haut de chaque rapport HTML Lighthouse (score + audits en échec).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { DIR } from './commun.mjs';
const phase = process.argv[2] || 'avant';
const dir = path.join(DIR, '..', 'mesures', phase, 'lighthouse');
const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 1100, height: 900 } });
for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.html'))) {
  await page.goto(pathToFileURL(path.join(dir, f)).href);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(dir, f.replace('.html', '.png')) });
}
console.log('captures faites');
await browser.close();
