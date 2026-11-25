// Éléments partagés par les scripts d'audit : URL de base, session, jeton.
import fs from 'node:fs';
import path from 'node:path';

export const BASE = process.env.BASE_URL || 'http://localhost:3000';
export const DIR = import.meta.dirname;
export const STATE = path.join(DIR, '.auth/state.json');

export function jeton() {
  const s = JSON.parse(fs.readFileSync(STATE, 'utf8'));
  const ck = s.cookies.filter((c) => c.name.startsWith('sb-') && c.name.includes('auth-token'))
    .sort((a, b) => a.name.localeCompare(b.name));
  let raw = ck.map((c) => decodeURIComponent(c.value)).join('');
  if (raw.startsWith('base64-')) raw = Buffer.from(raw.slice(7), 'base64').toString();
  return JSON.parse(raw).access_token;
}
export function cookieHeader() {
  const s = JSON.parse(fs.readFileSync(STATE, 'utf8'));
  return s.cookies.map((c) => `${c.name}=${c.value}`).join('; ');
}
export async function api(method, url, body) {
  const r = await fetch(`${BASE}${url}`, {
    method, headers: { Authorization: `Bearer ${jeton()}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!r.ok) throw new Error(`${method} ${url} → ${r.status} ${await r.text()}`);
  return r.json();
}
