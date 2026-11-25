// usage : node clavier.mjs avant|apres
// Vérifications que les outils automatiques ne font pas :
//  1. Sur chaque page : parcours complet au Tab. Pour chaque élément atteint, on
//     compare ses styles avec et sans focus (contour, ombre, bordure, fond) pour
//     savoir si le focus est visible, et on détecte un éventuel piège clavier.
//  2. Dans l'éditeur : Espace sur un bouton, raccourci S, forme d'onde et poignées
//     de région, annonce des notifications (aria-live) et durée d'affichage,
//     libellés des lignes de segment.
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import { BASE, DIR, STATE, api } from './commun.mjs';
import { SEGMENTS_TEST } from './preparer-session.mjs';
import { PAGES } from './pages.mjs';

const phase = process.argv[2] || 'avant';
const outDir = path.join(DIR, '..', 'mesures', phase);
fs.mkdirSync(path.join(outDir, 'captures'), { recursive: true });
const browser = await chromium.launch({ channel: 'msedge' });
const rapport = { phase, pages: [], editeur: {} };

// Exécuté dans la page : styles qui peuvent signaler le focus.
const STYLE_SRC = `(el) => { const s = getComputedStyle(el); return { outline: s.outlineStyle + ' ' + s.outlineWidth + ' ' + s.outlineColor, ow: parseFloat(s.outlineWidth), os: s.outlineStyle, shadow: s.boxShadow, border: s.borderColor, bg: s.backgroundColor }; }`;

async function parcoursTab(page) {
  await page.evaluate((src) => {
    const STYLE = eval(src);
    document.querySelectorAll('a[href],button,input,select,textarea,[tabindex],summary').forEach((el, i) => {
      el.dataset.auditId = String(i); el.__repos = STYLE(el);
    });
    document.activeElement?.blur(); window.scrollTo(0, 0);
  }, STYLE_SRC);
  const vus = []; let piege = null; let precedent = null; let meme = 0;
  for (let i = 0; i < 150; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate((src) => {
      const STYLE = eval(src);
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const f = STYLE(el); const r = el.__repos || f;
      const raisons = [];
      if (f.os !== 'none' && f.ow >= 1) raisons.push('contour ' + f.outline);
      if (f.shadow !== r.shadow && f.shadow !== 'none') raisons.push('ombre');
      if (f.border !== r.border) raisons.push('bordure');
      if (f.bg !== r.bg) raisons.push('fond');
      const nom = (el.getAttribute('aria-label') || el.labels?.[0]?.innerText || el.innerText || el.getAttribute('title') || el.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 50);
      return { id: el.dataset.auditId || ('x' + el.tagName), balise: el.tagName.toLowerCase(), nom, visible: raisons.length > 0, indicateur: raisons.join(', ') || 'aucun' };
    }, STYLE_SRC);
    if (!info) { if (vus.length) break; else continue; }
    if (vus.length && info.id === vus[0].id) break; // retour au début : pas de piège
    if (precedent === info.id) { meme++; if (meme >= 3) { piege = info; break; } } else meme = 0;
    precedent = info.id;
    if (!vus.some((v) => v.id === info.id)) vus.push(info);
  }
  return { elements: vus, piege };
}

for (const p of PAGES) {
  const opts = { viewport: { width: 1280, height: 800 } };
  if (p.connecte !== false) opts.storageState = STATE;
  const ctx = await browser.newContext(opts);
  const page = await ctx.newPage();
  await page.goto(BASE + p.url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(2000);
  // textContent (et non innerText) : un titre dans un <details> replié n'est pas vide,
  // il est seulement masqué ; on le signale par « (replié) ».
  const titres = await page.evaluate(() => [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => h.tagName + ' ' + (h.checkVisibility() ? '' : '(replié) ') + h.textContent.trim().replace(/\s+/g, ' ').slice(0, 40)));
  const titrePage = await page.title();
  const lang = await page.evaluate(() => document.documentElement.lang);
  const t = await parcoursTab(page);
  const invisibles = t.elements.filter((e) => !e.visible);
  rapport.pages.push({ page: p.slug, titrePage, lang, titres, nbElementsTab: t.elements.length, focusInvisible: invisibles.length, piege: t.piege, elements: t.elements });
  console.log(`${p.slug.padEnd(18)} ${t.elements.length} éléments au Tab, focus invisible : ${invisibles.length}, piège : ${t.piege ? t.piege.nom : 'non'} | titre « ${titrePage} »`);
  await ctx.close();
}

// ---------- Éditeur : tests spécifiques ----------
const ed = PAGES.find((p) => p.slug === 'editeur');
const SID = ed.url.split('/').pop();
const ctx = await browser.newContext({ storageState: STATE, viewport: { width: 1280, height: 800 } });
const page = await ctx.newPage();
await page.goto(BASE + ed.url, { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
const E = rapport.editeur;

// a) forme d'onde et poignées de région (WaveSurfer rend dans un shadow DOM ouvert)
E.formeOnde = await page.evaluate(() => {
  const host = [...document.querySelectorAll('div')].find((d) => d.shadowRoot);
  const sr = host?.shadowRoot;
  const conteneur = host?.parentElement;
  const regions = sr ? [...sr.querySelectorAll('[part~="region"]')] : [];
  const poignees = sr ? [...sr.querySelectorAll('[part~="region-handle"]')] : [];
  return {
    trouvee: !!host,
    conteneur_role: conteneur?.getAttribute('role') || null,
    conteneur_aria_label: conteneur?.getAttribute('aria-label') || null,
    regions: regions.length,
    regions_focalisables: regions.filter((r) => r.tabIndex >= 0).length,
    regions_avec_nom: regions.filter((r) => r.getAttribute('aria-label')).length,
    poignees: poignees.length,
    poignees_focalisables: poignees.filter((r) => r.tabIndex >= 0).length,
    poignees_avec_nom: poignees.filter((r) => r.getAttribute('aria-label')).length,
  };
});
E.boutonsReglageClavier = await page.locator('[data-testid="segment-adjust"] button').count();

// b) Espace avec le focus sur le bouton « Supprimer » du segment 3 (bouton nommé
//    « delete-segment » avant correction). Cible choisie parce que son action est
//    toujours acceptée et ne lance pas l'audio : si la lecture démarre, c'est
//    qu'Espace a été intercepté. (Versions précédentes de ce test : « début plus
//    tard » du segment 2, refusé par les règles métier même à la souris, puis
//    « fin plus tard », qui relance volontairement un aperçu audio.)
const lecture = () => page.evaluate(() => {
  const host = [...document.querySelectorAll('div')].find((d) => d.shadowRoot && d.shadowRoot.querySelector('audio,video'));
  const m = document.querySelector('audio,video') || host?.shadowRoot.querySelector('audio,video');
  return m ? !m.paused : null;
});
const bouton = page.locator('[data-idx="3"] button').last();
const nomBouton = await bouton.getAttribute('aria-label');
const lignesAvant = await page.locator('[data-idx]').count();
const lectureAvant = await lecture();
await bouton.focus();
await page.keyboard.press('Space');
await page.waitForTimeout(800);
const lignesApres = await page.locator('[data-idx]').count();
const lectureApres = await lecture();
E.espaceSurBouton = { bouton: nomBouton, segmentsAvant: lignesAvant, segmentsApres: lignesApres, boutonActive: lignesApres < lignesAvant, lectureAvant, lectureApres, lectureAudioDeclenchee: lectureAvant === false && lectureApres === true };
if (lectureApres) { await page.evaluate(() => document.activeElement?.blur()); await page.keyboard.press('Space'); await page.waitForTimeout(300); }
// remise en état des 3 segments de test (base locale) avant la suite
await page.waitForTimeout(3500); // laisse partir la sauvegarde automatique
await api('PUT', `/api/session/${SID}/segments`, { segments: SEGMENTS_TEST });
await page.reload({ waitUntil: 'networkidle' });
await page.waitForTimeout(3000);

// c) dialogue modal : le focus reste-t-il dedans ? On provoque le dialogue
//    « Durée de segment invalide » : S avec le curseur à 40 s, soit 24,9 s après
//    la fin du dernier segment (15,1 s), au-delà du maximum de 15 s.
await page.evaluate(() => document.activeElement?.blur());
for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowLeft'); // curseur ramené à 0 s
for (let i = 0; i < 8; i++) await page.keyboard.press('ArrowRight'); // 40 s
await page.keyboard.press('s');
await page.waitForTimeout(400);
const dlg = page.locator('[role="alertdialog"]');
if (await dlg.count()) {
  const suite = [];
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press('Tab');
    suite.push(await page.evaluate(() => {
      const d = document.querySelector('[role="alertdialog"]');
      const a = document.activeElement;
      return { dansDialogue: !!d && d.contains(a), element: (a?.getAttribute('aria-label') || a?.innerText || a?.tagName || '').trim().slice(0, 30) };
    }));
  }
  await page.screenshot({ path: path.join(outDir, 'captures', 'editeur-dialogue-apres-4-tab.png') });
  E.dialogueModal = { focusResteDansDialogue: suite.every((s) => s.dansDialogue), parcours: suite };
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
} else E.dialogueModal = 'dialogue non déclenché';

// d) raccourci S + notification : curseur à 25 s, soit 9,9 s après la fin du dernier segment (15,1 s)
await page.evaluate(() => document.activeElement?.blur());
const nAvant = await page.locator('[data-idx]').count();
for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowLeft');
for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
await page.keyboard.press('s');
await page.waitForTimeout(400);
const nApres = await page.locator('[data-idx]').count();
const toast = await page.evaluate(() => {
  const t = document.querySelector('[data-testid="toast"]');
  if (!t) return null;
  let n = t, live = null, role = null;
  while (n && n !== document.body) { live = live || n.getAttribute('aria-live'); role = role || n.getAttribute('role'); n = n.parentElement; }
  return { texte: t.innerText, aria_live: live, role };
});
await page.screenshot({ path: path.join(outDir, 'captures', 'editeur-apres-raccourci-S.png') });
const t0 = Date.now();
if (toast) await page.waitForSelector('[data-testid="toast"]', { state: 'detached', timeout: 20000 }).catch(() => {});
E.raccourciS = { segmentsAvant: nAvant, segmentsApres: nApres, segmentCree: nApres > nAvant };
// Zone live qui contient le texte de la notification, s'il y en a une
// (role status/alert ou aria-live), y compris une zone visuellement masquée.
const zoneLive = toast ? await page.evaluate((txt) => {
  const z = [...document.querySelectorAll('[aria-live],[role="status"],[role="alert"]')].find((n) => n.textContent.includes(txt));
  return z ? { role: z.getAttribute('role'), aria_live: z.getAttribute('aria-live') } : null;
}, toast.texte) : null;
E.notification = toast ? { ...toast, zoneLiveQuiAnnonce: zoneLive, dureeAffichage_ms_environ: Date.now() - t0 + 400 } : 'aucune notification observée';

// d) statut de sauvegarde
E.statutSauvegarde = await page.evaluate(() => {
  const s = document.querySelector('[data-testid="autosave-status"]');
  if (!s) return null;
  let n = s, live = null;
  while (n && n !== document.body) { live = live || n.getAttribute('aria-live'); n = n.parentElement; }
  const z = document.querySelector('[data-testid="autosave-live"]');
  return { texte: s.innerText, aria_label: s.getAttribute('aria-label'), aria_live: live,
    zoneLiveSauvegarde: z ? { role: z.getAttribute('role'), aria_live: z.getAttribute('aria-live') } : null };
});
// L'annonce « Sauvegardé » arrive-t-elle après la sauvegarde automatique (3 s) ?
await page.waitForTimeout(4500);
E.annonceSauvegarde = await page.evaluate(() => document.querySelector('[data-testid="autosave-live"]')?.textContent ?? null);

// e) libellés ARIA dans les lignes de segment
E.libellesSegments = await page.evaluate(() => [...new Set([...document.querySelectorAll('[data-idx] [aria-label]')].map((e) => e.tagName.toLowerCase() + '[aria-label="' + e.getAttribute('aria-label') + '"]'))]);

// f) captures du focus clavier (dialogue éventuel fermé d'abord)
if (await page.locator('[role="alertdialog"]').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
await page.screenshot({ path: path.join(outDir, 'captures', 'editeur-focus-tab6.png') });
await page.locator('[data-idx="1"] textarea').focus();
await page.screenshot({ path: path.join(outDir, 'captures', 'editeur-focus-champ.png') });

console.log(JSON.stringify(E, null, 1));
fs.writeFileSync(path.join(outDir, 'clavier.json'), JSON.stringify(rapport, null, 2));
await browser.close();
