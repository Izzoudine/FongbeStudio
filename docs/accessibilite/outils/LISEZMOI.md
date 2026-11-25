# Outils de mesure d'accessibilité

Scripts qui produisent les mesures de `../mesures/avant/` et `../mesures/apres/`. Ils pilotent Microsoft Edge, déjà installé sur le poste, via Playwright : aucun navigateur n'est téléchargé.

## Prérequis

1. Backend local sur le port 8000. Depuis `backend/`, avec `SUPABASE_URL` défini :
   `.venv/Scripts/python.exe -m uvicorn app.main:app --port 8000`
2. Frontend de production sur le port 3000. Depuis `web/` : `npm run build`, puis `npx next start -p 3000`.
3. Dans ce dossier, une fois : `PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm install`.
4. Identifiants du compte de test : `EMAIL` et `PASSWORD` dans `fongbe-dataset-studio/.env`. Ils ne sont jamais affichés ni versionnés.

## Ordre d'exécution

```bash
node login.mjs                 # connexion, session dans .auth/ (non versionné)
node preparer-session.mjs      # session de test GEN 1 avec 3 segments (base locale)
node axe.mjs avant             # remplacer « avant » par « apres » pour la seconde mesure
node lighthouse.mjs avant
node captures-lighthouse.mjs avant
node preparer-session.mjs && node clavier.mjs avant
node contrastes.mjs avant
node affichage.mjs avant
```

`preparer-session.mjs` remet la session de test dans le même état avant `clavier.mjs`, pour que les deux mesures partent des mêmes données.
