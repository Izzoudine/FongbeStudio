// usage : node lighthouse.mjs avant|apres
// Lighthouse, catégorie Accessibilité seule, profil bureau, dans Edge piloté
// par Playwright (pour garder la session). Le stockage n'est pas réinitialisé
// entre les pages, sinon la session serait perdue.
import { chromium } from 'playwright';
import lighthouse from 'lighthouse';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { BASE, DIR, STATE } from './commun.mjs';
import { PAGES } from './pages.mjs';

const phase = process.argv[2] || 'avant';
const out = path.join(DIR, '..', 'mesures', phase, 'lighthouse');
fs.mkdirSync(out, { recursive: true });
const PORT = 9333;
const scores = [];
for (const connecte of [false, true]) {
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'lh-'));
  const ctx = await chromium.launchPersistentContext(profil, { channel: 'msedge', headless: true, args: [`--remote-debugging-port=${PORT}`] });
  if (connecte) await ctx.addCookies(JSON.parse(fs.readFileSync(STATE, 'utf8')).cookies);
  for (const p of PAGES.filter((x) => (x.connecte !== false) === connecte)) {
    const r = await lighthouse(BASE + p.url, { port: PORT, output: 'html', onlyCategories: ['accessibility'], disableStorageReset: true, formFactor: 'desktop', screenEmulation: { disabled: true }, logLevel: 'error' });
    const lhr = r.lhr;
    fs.writeFileSync(path.join(out, `${p.slug}.html`), r.report);
    const echecs = Object.values(lhr.audits).filter((a) => a.score === 0 && lhr.categories.accessibility.auditRefs.some((ref) => ref.id === a.id && ref.weight > 0)).map((a) => a.id);
    scores.push({ page: p.slug, url: new URL(lhr.finalDisplayedUrl).pathname, score: Math.round(lhr.categories.accessibility.score * 100), audits_en_echec: echecs, version: lhr.lighthouseVersion });
    console.log(`${p.slug.padEnd(18)} ${scores.at(-1).score}  ${echecs.join(', ')}  [${scores.at(-1).url}]`);
  }
  await ctx.close();
}
fs.writeFileSync(path.join(DIR, '..', 'mesures', phase, 'lighthouse.json'), JSON.stringify(scores, null, 2));
