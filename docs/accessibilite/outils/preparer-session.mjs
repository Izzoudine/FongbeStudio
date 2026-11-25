// Crée (ou reprend) une session locale sur GEN 1 avec 3 segments de test,
// pour que l'éditeur affiche des lignes de segment pendant l'audit.
import fs from 'node:fs';
import path from 'node:path';
import { api, DIR } from './commun.mjs';

export const SEGMENTS_TEST = [
  { idx: 1, start_ms: 0, end_ms: 4200, text: 'Segment de test un' },
  { idx: 2, start_ms: 4200, end_ms: 9800, text: 'Segment de test deux' },
  { idx: 3, start_ms: 9800, end_ms: 15100, text: '' },
];

export async function preparer() {
  const s = await api('POST', '/api/session', { book: 'GEN', chapter: 1 });
  await api('PUT', `/api/session/${s.id}/segments`, { segments: SEGMENTS_TEST });
  fs.writeFileSync(path.join(DIR, '.auth/session.json'), JSON.stringify({ id: s.id }));
  return s.id;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(import.meta.filename)) {
  console.log('session prête :', await preparer());
}
