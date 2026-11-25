// usage : node contrastes.mjs avant|apres
// Contraste des composants d'interface (WCAG 1.4.11, 3:1 minimum) : bordure de
// chaque champ de saisie et liste comparée au fond qui l'entoure, couleurs lues
// dans la page rendue. Contraste des couleurs d'état (erreur) sur chaque fond.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { BASE, DIR, STATE } from './commun.mjs';
import { PAGES } from './pages.mjs';

const phase = process.argv[2] || 'avant';
const outDir = path.join(DIR, '..', 'mesures', phase);
const browser = await chromium.launch({ channel: 'msedge' });
const res = [];
const slugs = ['connexion', 'accueil', 'editeur', 'mon-travail', 'telechargement'];
for (const p of PAGES.filter((x) => slugs.includes(x.slug))) {
  const ctx = await browser.newContext(p.connecte === false ? {} : { storageState: STATE });
  const page = await ctx.newPage();
  await page.goto(BASE + p.url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  const champs = await page.evaluate(() => {
    const rgb = (c) => (c.match(/[\d.]+/g) || []).slice(0, 4).map(Number);
    const L = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const cr = (a, b) => { const x = L(a), y = L(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const fondDe = (el) => { let n = el.parentElement; while (n) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.length === 3 || (c[3] ?? 1) > 0.5) return c.slice(0, 3); n = n.parentElement; } return [255, 255, 255]; };
    return [...document.querySelectorAll('input:not([type=checkbox]):not([type=hidden]),select,textarea')].map((el) => {
      const s = getComputedStyle(el);
      const bord = rgb(s.borderTopColor).slice(0, 3); const autour = fondDe(el);
      return { champ: el.getAttribute('aria-label') || el.labels?.[0]?.innerText.trim().slice(0, 30) || el.tagName.toLowerCase(), bordure: s.borderTopColor, fondAutour: `rgb(${autour.join(', ')})`, contraste: Math.round(cr(bord, autour) * 100) / 100 };
    });
  });
  for (const c of champs) res.push({ page: p.slug, ...c, conforme: c.contraste >= 3 });
  await ctx.close();
}
// Couleur d'erreur sur chaque fond du thème (lue dans la feuille de style compilée)
const page = await browser.newPage();
await page.goto(BASE + '/login');
const etats = await page.evaluate(() => {
  const probe = (cls) => { const d = document.createElement('div'); d.className = cls; document.body.appendChild(d); const s = getComputedStyle(d); const v = { color: s.color, bg: s.backgroundColor }; d.remove(); return v; };
  const rgb = (c) => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
  const L = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const cr = (a, b) => { const x = L(a), y = L(b); return Math.round(((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)) * 100) / 100; };
  const out = [];
  for (const t of ['text-err', 'text-warn', 'text-ok', 'text-muted', 'text-accent']) for (const f of ['bg-bg', 'bg-panel', 'bg-panel2']) {
    const a = probe(t).color, b = probe(f).bg; out.push({ texte: t, fond: f, couleur: a, fondCouleur: b, contraste: cr(rgb(a), rgb(b)) });
  }
  return out;
});
for (const e of etats) e.conforme_texte_normal = e.contraste >= 4.5;
fs.writeFileSync(path.join(outDir, 'contrastes.json'), JSON.stringify({ bordures_champs: res, couleurs_etat: etats }, null, 2));
for (const r of res) console.log(`${r.page.padEnd(15)} ${String(r.champ).padEnd(32)} ${r.contraste}:1 ${r.conforme ? 'OK' : 'ÉCHEC'}`);
for (const e of etats.filter((x) => !x.conforme_texte_normal)) console.log(`état ${e.texte} sur ${e.fond} : ${e.contraste}:1 (texte normal < 4,5)`);
await browser.close();
