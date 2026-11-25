import fs from 'node:fs';
import path from 'node:path';
import { DIR } from './commun.mjs';
const sid = JSON.parse(fs.readFileSync(path.join(DIR, '.auth/session.json'), 'utf8')).id;
// connecte : false = audité sans session (page de connexion)
export const PAGES = [
  { slug: 'connexion', url: '/login', connecte: false },
  { slug: 'accueil', url: '/' },
  { slug: 'editeur', url: `/editor/${sid}` },
  { slug: 'mon-travail', url: '/mon-travail' },
  { slug: 'telechargement', url: '/telechargement' },
  { slug: 'analyse', url: '/analysis' },
  { slug: 'admin', url: '/admin' },
  { slug: 'admin-avancement', url: '/admin/avancement' },
  { slug: 'admin-competition', url: '/admin/competition' },
  { slug: 'admin-versions', url: '/admin/versions' },
  { slug: 'admin-alignement', url: '/admin/alignement' },
];
