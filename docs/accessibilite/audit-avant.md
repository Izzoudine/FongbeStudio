# Audit d'accessibilité — mesure AVANT corrections

- **Application** : Fongbe Dataset Studio, frontend `web/` (Next.js 15, React 19)
- **Version auditée** : branche `main`, commit `d76a518`, build de production (`next build` + `next start`)
- **Date** : 25 novembre 2026
- **Référentiel** : WCAG 2.1 niveau AA (correspondance RGAA 4.1 indiquée quand elle existe)
- **Environnement** : Windows 11, Microsoft Edge 158.0.4370.33 (moteur Chromium, sans interface), frontend sur `localhost:3000`, backend FastAPI local sur `localhost:8000` avec la base de développement locale. Compte de test avec le rôle admin, pour accéder à toutes les pages.

## 1. Méthode

Tout ce qui figure dans ce document a été **mesuré en exécutant** l'application. Les scripts sont dans [`outils/`](outils/) et peuvent être relancés à l'identique (voir [outils/LISEZMOI.md](outils/LISEZMOI.md)).

| Mesure | Outil | Script | Résultat brut |
|---|---|---|---|
| Règles automatiques WCAG 2.0/2.1 A et AA | axe-core 4.10 via Playwright | `axe.mjs` | [mesures/avant/axe.json](mesures/avant/axe.json) |
| Score Accessibilité | Lighthouse 12.3 (profil bureau) | `lighthouse.mjs` | [mesures/avant/lighthouse.json](mesures/avant/lighthouse.json), rapports HTML et captures dans [mesures/avant/lighthouse/](mesures/avant/lighthouse/) |
| Parcours au clavier, focus visible, pièges, tests de l'éditeur | Playwright (vérifications scriptées) | `clavier.mjs` | [mesures/avant/clavier.json](mesures/avant/clavier.json) |
| Contraste des bordures de champs et des couleurs d'état | Playwright (couleurs lues dans la page rendue) | `contrastes.mjs` | [mesures/avant/contrastes.json](mesures/avant/contrastes.json) |
| Affichage bureau, zoom 200 %, téléphone 375 px | Playwright (captures + mesure du défilement horizontal) | `affichage.mjs` | [mesures/avant/affichage.json](mesures/avant/affichage.json), [mesures/avant/captures/](mesures/avant/captures/) |

**Pages auditées (11)** : connexion `/login`, accueil et choix du chapitre `/`, éditeur `/editor/[sessionId]` (session de test GEN 1 avec 3 segments), Mon travail, Téléchargement, Analyse, et les 5 pages d'administration (`/admin`, avancement, compétition, versions, alignement).

**Non vérifié** : aucun test n'a été fait avec un vrai lecteur d'écran (NVDA, TalkBack). Les annonces vocales sont déduites de l'arbre d'accessibilité (`role`, `aria-live`, noms accessibles), pas écoutées.

## 2. Scores

| Page | Lighthouse | axe : règles en échec (occurrences) | Éléments au Tab | Focus invisible | Piège clavier |
|---|---|---|---|---|---|
| Connexion | 100 | 0 | 3 | 0 | non |
| Accueil | 100 | 0 | 10 | 0 | non |
| Éditeur | 98 | 0 | 38 | 0 | non (hors dialogue, voir A2) |
| Mon travail | 100 | 0 | 4 | 0 | non |
| Téléchargement | 100 | 0 | 6 | 0 | non |
| Analyse | 98 | 0 | 7 | 0 | non |
| Admin | 100 | 0 | 7 | 0 | non |
| Admin — avancement | 100 | 0 | 4 | 0 | non |
| Admin — compétition | 100 | 0 | 2 | 0 | non |
| Admin — versions | 96 | 1 (6) | 8 | 0 | non |
| Admin — alignement | 100 | 0 | 3 | 0 | non |

Les outils automatiques donnent un résultat flatteur : 96 à 100, une seule règle axe en échec. Les vérifications manuelles ci-dessous trouvent **14 problèmes**, dont 3 majeurs, que ces outils ne détectent pas.

## 3. Problèmes relevés

Gravité : **majeure** = bloque une tâche pour une partie des utilisateurs ; **moyenne** = gêne réelle sans blocage ; **mineure** = confort ou bruit.

| N° | Page | Critère WCAG 2.1 (RGAA) | Gravité | Problème | Preuve |
|---|---|---|---|---|---|
| A1 | Éditeur | 2.1.1 Clavier (RGAA 12.9) | Majeure | Avec le focus sur un bouton (ex. « début plus tard »), **Espace lance la lecture audio** au lieu d'activer le bouton. Les boutons de l'éditeur ne s'activent pas à la barre d'espace. | `clavier.json` → `editeur.espaceSurBouton` : `boutonActive: false`, `lectureAudioDeclenchee: true` |
| A2 | Éditeur | 2.4.3 Parcours du focus (RGAA 12.8) | Majeure | Le dialogue modal « Durée de segment invalide » (`aria-modal="true"`) **ne retient pas le focus** : dès le premier Tab, le focus passe sur « Marquer fini », « Chapitre suivant »… de la page masquée derrière. | `clavier.json` → `editeur.dialogueModal.focusResteDansDialogue: false` ; capture `editeur-dialogue-apres-4-tab.png` |
| A3 | Connexion, accueil, éditeur, Mon travail, Téléchargement | 1.4.11 Contraste du contenu non textuel (RGAA 3.3) | Majeure | Bordure des champs et listes à **1,26:1** sur le fond qui les entoure (3:1 exigé). 11 champs sur 11 mesurés. Les zones de saisie sont presque invisibles. | `contrastes.json` → `bordures_champs` |
| A4 | Admin — versions (et partout où `text-err` est sur un panneau) | 1.4.3 Contraste minimum (RGAA 3.2) | Moyenne | Boutons « Supprimer » en rouge `#e74c3c` sur `#222630` : **3,96:1** (4,5:1 exigé). La même couleur fait 4,41:1 sur `#1a1d24`. | axe `color-contrast` (6 occurrences) ; Lighthouse 96 ; `contrastes.json` → `couleurs_etat` |
| A5 | Accueil, Téléchargement | 2.5.3 Étiquette dans le nom (RGAA 6.1) | Moyenne | Les listes « Livre » et « Chapitre » ont `aria-label="book"` et `aria-label="chapter"`, qui remplacent le libellé visible. Un utilisateur de commande vocale qui dit « Livre » ne les trouve pas, et le lecteur d'écran annonce « book ». | `clavier.json` → nom des éléments ; `Picker.tsx` l. 116 et 129, `telechargement/page.tsx` l. 170 |
| A6 | Éditeur | 4.1.2 Nom, rôle, valeur (RGAA 7.1) | Moyenne | Libellés techniques en anglais : champs nommés `segment-1-text`…, bouton `delete-segment`, et `aria-label` « segment-index » et « segment-duration » sur des éléments sans rôle, que les lecteurs d'écran ignorent ou lisent mal. | `clavier.json` → `editeur.libellesSegments` ; axe « à vérifier » `aria-prohibited-attr` (8 occurrences sur l'éditeur) |
| A7 | Éditeur | 4.1.3 Messages d'état | Moyenne | Les notifications (« Segment créé », erreurs) n'ont ni `role` ni `aria-live` : un lecteur d'écran ne les annonce pas. Elles disparaissent après environ 2,4 s. | `clavier.json` → `editeur.notification` : `aria_live: null`, `role: null`, affichage mesuré ≈ 2,8 s |
| A8 | Éditeur | 4.1.3 Messages d'état | Moyenne | L'état de sauvegarde (« ● modifié », « sauvegardé ») est un `span` avec un `aria-label`, sans `aria-live` : les changements ne sont pas annoncés. | `clavier.json` → `editeur.statutSauvegarde` |
| A9 | Éditeur | 2.1.4 Raccourcis clavier (RGAA 12.11) | Moyenne | Raccourcis à une touche (S, W, Espace, flèches) actifs sur toute la page, sans moyen de les désactiver ou de les modifier. | `clavier.json` → `editeur.raccourciS.segmentCree: true` avec le focus sur la page ; `editor/[sessionId]/page.tsx` l. 353-389 |
| A10 | Toutes (11) | 2.4.2 Titre de page (RGAA 8.5, 8.6) | Moyenne | Toutes les pages ont le même titre « Fongbe Dataset Studio ». | `clavier.json` → `titrePage` sur chaque page |
| A11 | Éditeur, Analyse | 1.3.1 Information et relations (RGAA 9.1) | Mineure | Hiérarchie des titres sautée : h1 puis h3, sans h2. | Lighthouse `heading-order` (éditeur 98, analyse 98) ; `clavier.json` → `titres` |
| A12 | Éditeur | 4.1.2 Nom, rôle, valeur (RGAA 7.1) | Mineure | La forme d'onde n'a ni rôle ni nom accessible. Ses 3 régions et 6 poignées ne sont ni atteignables au clavier ni nommées. Une **alternative clavier existe** : 15 boutons de réglage ±0,2 s et « fin au curseur », donc 2.1.1 est respecté pour cette fonction. | `clavier.json` → `editeur.formeOnde` |
| A13 | Éditeur | 3.1.2 Langue d'un passage (RGAA 8.7) | Mineure | Certains messages sont en anglais dans une page déclarée en français (« cursor out of range »). | `clavier.json` → notification observée lors d'un essai de découpe hors limites |
| A14 | Toutes | 1.1.1 Contenu non textuel (RGAA 1.2) | Mineure | Les titres h1/h2 commencent par un émoji décoratif non masqué (« 📖 Bǐbɛ́mɛ 1 », « ⏱️ Avancement »), lu à voix haute par les lecteurs d'écran. | `clavier.json` → `titres` |

> **Erratum sur la preuve de A1.** Le premier test visait le bouton « début plus tard » du segment 2. Ce réglage est refusé par les règles métier (segment de moins de 5 s), même au clic de souris : « bouton non activé » ne prouvait donc rien. Le test a été refait sur la **version d'origine** (commit `d76a518`, recompilée à part et servie sur le port 3001) avec le bouton « Supprimer » du segment 3, dont l'action est toujours acceptée et ne lance pas l'audio. Résultat : segment non supprimé (3 → 3) et lecture audio lancée. A1 est donc confirmé. Voir [mesures/avant-controle/clavier.json](mesures/avant-controle/clavier.json), qui confirme aussi A2, A7 et A8 avec la version finale du script.
>
> **Erratum (corrigé après le premier commit de ce document).** La première version de A11 signalait aussi « 4 titres h4 vides » sur la page Analyse. C'était une erreur du script de mesure : il lisait `innerText`, qui renvoie une chaîne vide pour un contenu non affiché. Ces 4 titres ont bien un texte (« Top 200 mots par fréquence », « Mots rares… ») ; ils sont dans des blocs `<details>` repliés. Vérifié dans la page avec `textContent` et `checkVisibility()`. Le script lit désormais `textContent` et marque ces titres « (replié) ».

## 4. Points vérifiés et conformes

| Critère | Résultat mesuré |
|---|---|
| 3.1.1 Langue de la page | `lang="fr"` sur les 11 pages |
| 2.4.7 Focus visible | Les 92 éléments atteints au Tab sur les 11 pages ont un indicateur de focus (contour du navigateur, ou bordure bleue sur les champs). Capture `editeur-focus-champ.png` |
| 2.1.2 Pas de piège au clavier | Le parcours au Tab revient au premier élément sur toutes les pages |
| 1.4.4 Zoom 200 % et 1.4.10 Redistribution | 0 défilement horizontal sur 33 affichages (11 pages × bureau, 200 %, téléphone 375 px) ; captures dans `mesures/avant/captures/` |
| 4.1.2 Boutons-icônes | axe `button-name` réussi sur toutes les pages : les boutons-icônes ont un nom |
| 3.3.2 / 1.3.1 Étiquettes de champs | axe `label` réussi sur toutes les pages |
| Dialogue : focus initial | À l'ouverture, le focus est sur « Compris » (`autoFocus`) ; Échap ferme le dialogue |
| Contraste du texte courant | Hors A4, aucun échec `color-contrast` d'axe sur les 11 pages |
