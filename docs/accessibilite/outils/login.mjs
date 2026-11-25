// Connexion avec le compte de test (identifiants lus dans fongbe-dataset-studio/.env,
// jamais affichés) et sauvegarde de la session dans .auth/state.json (non versionné).
import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';

const envPath = path.resolve(import.meta.dirname, '../../../../.env');
const env = Object.fromEntries(fs.readFileSync(envPath, 'utf8').split(/\r?\n/)
  .filter((l) => l.includes('=')).map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim().replace(/^"|"$/g, '')]));
const BASE = process.env.BASE_URL || 'http://localhost:3000';

const browser = await chromium.launch({ channel: 'msedge' });
const ctx = await browser.newContext();
const page = await ctx.newPage();
await page.goto(`${BASE}/login`);
await page.getByLabel('Email').fill(env.EMAIL);
await page.getByLabel('Mot de passe').fill(env.PASSWORD);
await page.getByRole('button', { name: 'Se connecter' }).click();
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 20000 }).catch(() => {});
const err = await page.getByRole('alert').textContent().catch(() => null);
fs.mkdirSync(path.join(import.meta.dirname, '.auth'), { recursive: true });
await ctx.storageState({ path: path.join(import.meta.dirname, '.auth/state.json') });
console.log('URL après connexion :', new URL(page.url()).pathname, err ? `| erreur : ${err}` : '');
await browser.close();
