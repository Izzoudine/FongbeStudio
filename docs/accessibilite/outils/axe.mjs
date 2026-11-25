// usage : node axe.mjs avant|apres
// Lance axe-core (règles WCAG 2.0 et 2.1, niveaux A et AA) sur chaque page,
// dans Edge, et écrit ../mesures/<phase>/axe.json (résumé) + resultats-bruts/.
import { chromium } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import fs from 'node:fs';
import path from 'node:path';
import { BASE, DIR, STATE } from './commun.mjs';
import { PAGES } from './pages.mjs';

const phase = process.argv[2] || 'avant';
const out = path.join(DIR, '..', 'mesures', phase);
const raw = path.join(DIR, 'resultats-bruts', phase);
fs.mkdirSync(out, { recursive: true }); fs.mkdirSync(raw, { recursive: true });

const browser = await chromium.launch({ channel: 'msedge' });
const resume = { phase, date: new Date().toISOString(), outil: '', pages: [] };
for (const p of PAGES) {
  const ctx = await browser.newContext(p.connecte === false ? {} : { storageState: STATE });
  const page = await ctx.newPage();
  await page.goto(BASE + p.url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2500);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  resume.outil = `axe-core ${r.testEngine.version}`;
  fs.writeFileSync(path.join(raw, `axe-${p.slug}.json`), JSON.stringify(r, null, 1));
  const v = r.violations.map((x) => ({
    regle: x.id, impact: x.impact, criteres: x.tags.filter((t) => /^wcag\d{3,}$/.test(t)),
    description: x.help, occurrences: x.nodes.length,
    exemples: x.nodes.slice(0, 3).map((n) => n.target.join(' ')),
  }));
  resume.pages.push({ page: p.slug, url: new URL(page.url()).pathname, violations: v,
    total_occurrences: v.reduce((a, b) => a + b.occurrences, 0), regles_passees: r.passes.length, a_verifier: r.incomplete.length });
  console.log(`${p.slug.padEnd(18)} ${v.length} règles en échec, ${resume.pages.at(-1).total_occurrences} occurrences, ${r.incomplete.length} à vérifier`);
  await ctx.close();
}
fs.writeFileSync(path.join(out, 'axe.json'), JSON.stringify(resume, null, 2));
await browser.close();
