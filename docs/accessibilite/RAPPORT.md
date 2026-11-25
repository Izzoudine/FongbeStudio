# Rapport d'accessibilité — Fongbe Dataset Studio

**Résultat : sur 15 problèmes relevés, 13 sont corrigés, 1 est corrigé en partie (poignées de la forme d'onde) et 1 reste non conforme sur décision du responsable (raccourcis à une touche).** Lighthouse passe de 96–100 à 100 sur les 11 pages. axe-core passe de 1 règle en échec (6 occurrences) à 0. Surtout, les vérifications manuelles scriptées ont trouvé et fait corriger 3 blocages majeurs, que les outils automatiques ne détectaient pas.

- **Application** : frontend `web/` (Next.js 15, React 19) de Fongbe Dataset Studio, outil de transcription audio en fongbe
- **Référentiel** : WCAG 2.1 niveau AA (correspondances RGAA 4.1 dans le détail)
- **Période** : 25 novembre 2026
- **Branche** : `accessibilite` (11 commits, non poussée, non déployée)
- **Détail** : [audit-avant.md](audit-avant.md) · [audit-apres.md](audit-apres.md) · scripts de mesure rejouables dans [outils/](outils/)

## 1. Méthode

Chaque constat est **mesuré en exécutant l'application**, pas déduit de la lecture du code. Le frontend tourne en build de production avec le backend local. Les mêmes scripts sont passés avant et après correction.

1. **axe-core 4.10** (règles WCAG 2.0/2.1 A et AA) sur les 11 pages, dans Microsoft Edge 158 piloté par Playwright.
2. **Lighthouse 12.3**, catégorie Accessibilité, sur les 11 pages.
3. **Vérifications manuelles scriptées** (Playwright) : parcours complet au Tab avec détection du focus visible et des pièges ; touche Espace sur un bouton ; raccourci S ; confinement du focus dans le dialogue modal ; zones live des notifications et de la sauvegarde ; nom de la forme d'onde.
4. **Contrastes** lus sur les couleurs réellement rendues : bordures de champs (1.4.11) et couleurs d'état (1.4.3).
5. **Affichage** : bureau 1280 px, zoom 200 %, téléphone 375 px, avec mesure du défilement horizontal.

## 2. Scores avant / après par page

| Page | Lighthouse avant | Lighthouse après | axe avant | axe après |
|---|---|---|---|---|
| Connexion | 100 | 100 | 0 | 0 |
| Accueil (choix du chapitre) | 100 | 100 | 0 | 0 |
| Éditeur | 98 | **100** | 0 | 0 |
| Mon travail | 100 | 100 | 0 | 0 |
| Téléchargement | 100 | 100 | 0 | 0 |
| Analyse | 98 | **100** | 0 | 0 |
| Admin | 100 | 100 | 0 | 0 |
| Admin — avancement | 100 | 100 | 0 | 0 |
| Admin — compétition | 100 | 100 | 0 | 0 |
| Admin — versions | 96 | **100** | 1 règle (6) | **0** |
| Admin — alignement | 100 | 100 | 0 | 0 |

| Vérification manuelle (éditeur) | Avant | Après |
|---|---|---|
| Espace sur « Supprimer le segment 3 » | segment non supprimé, audio lancé | segment supprimé, pas d'audio |
| Tab dans le dialogue « Durée de segment invalide » | le focus sort dès le 1er Tab | le focus reste dans le dialogue |
| Notification « Segment créé » | aucune zone live | annoncée (`role="status"`) |
| Sauvegarde automatique | rien d'annoncé | « Sauvegardé » annoncé |
| Bordure des champs (3:1 exigé) | 1,26:1 sur 11/11 champs | 3,55:1 sur 10/10 champs |
| Titres de page | 1 seul titre pour 11 pages | 11 titres distincts |

La ligne « Avant » des deux premiers tests vient de [mesures/avant-controle/](mesures/avant-controle/clavier.json) : la version finale du script passée sur la version d'origine (voir § 6).

### Captures des rapports Lighthouse

| Page | Avant | Après |
|---|---|---|
| Admin — versions | ![Lighthouse avant, versions : 96](mesures/avant/lighthouse/admin-versions.png) | ![Lighthouse après, versions : 100](mesures/apres/lighthouse/admin-versions.png) |
| Éditeur | ![Lighthouse avant, éditeur : 98](mesures/avant/lighthouse/editeur.png) | ![Lighthouse après, éditeur : 100](mesures/apres/lighthouse/editeur.png) |
| Analyse | ![Lighthouse avant, analyse : 98](mesures/avant/lighthouse/analyse.png) | ![Lighthouse après, analyse : 100](mesures/apres/lighthouse/analyse.png) |

Les captures des 11 pages, avant et après, sont dans `mesures/avant/lighthouse/` et `mesures/apres/lighthouse/`, avec les rapports HTML complets.

## 3. Problèmes corrigés

| N° | Gravité | Critère | Correction | Commit |
|---|---|---|---|---|
| A1 | Majeure | 2.1.1 Clavier | Espace active le bouton, le lien ou la liste qui a le focus | `e88d4ba` |
| A2 | Majeure | 2.4.3 Parcours du focus | Focus confiné dans les 2 dialogues modaux, rendu à la fermeture | `e88d4ba` |
| A3 | Majeure | 1.4.11 Contraste non textuel | Bordure des champs `#2a2f3a` → `#6b7385` | `f7bf0fb` |
| A4 | Moyenne | 1.4.3 Contraste | Rouge d'erreur `#e74c3c` → `#ff6b5e` ; texte sombre sur le bouton rouge « Tout supprimer » | `f7bf0fb` |
| A5 | Moyenne | 2.5.3 Étiquette dans le nom | Listes nommées par leur libellé visible (« Livre », « Chapitre ») | `6cc9bed` |
| A6 | Moyenne | 4.1.2 Nom, rôle, valeur | Noms en français ; `aria-label` interdits retirés | `6cc9bed` |
| A7 | Moyenne | 4.1.3 Messages d'état | Notifications annoncées (zones live polite et assertive) | `c7826e4` |
| A8 | Moyenne | 4.1.3 Messages d'état | « Sauvegardé » et « Erreur de sauvegarde » annoncés | `c7826e4` |
| A10 | Moyenne | 2.4.2 Titre de page | Un titre par page ; l'éditeur affiche le chapitre | `e1329cd`, `b7dd482` |
| A11 | Mineure | 1.3.1 Information et relations | Hiérarchie des titres sans saut | `e1329cd` |
| A13 | Mineure | 3.1.2 Langue d'un passage | Messages de découpe en français | `6cc9bed` |
| A14 | Mineure | 1.1.1 Contenu non textuel | 19 émojis décoratifs de titres masqués | `6cc9bed` |
| A15 | Mineure | 4.1.2 Nom, rôle, valeur | Adresse du compte : contexte en texte masqué | `3ddce87` |

**Tests ajoutés** (`ba4e3c4` et `e88d4ba`) :
- `useFocusTrap` : 2 tests (confinement, retour du focus) ;
- vitest-axe sur SegmentRow, Picker et Toast : 3 tests. Ils passent les règles WCAG A/AA, sauf le contraste, que jsdom ne calcule pas, et vérifient les noms et les zones live. Contrôle par mutation : réintroduire `aria-label="book"` fait échouer le test Picker ;
- Toast : 1 test des zones live.

Les tests existants Picker et SegmentRow ont été adaptés aux nouveaux noms accessibles.

## 4. Problèmes restants

| N° | Problème | Raison |
|---|---|---|
| A9 | Raccourcis à une touche (S, W, Espace, flèches) sans moyen de les désactiver — WCAG 2.1.4, niveau A, **non conforme** | Décision du responsable du projet : outil interne pour des transcripteurs formés, raccourcis au cœur du travail. Ils sont déjà inactifs dans les champs de saisie, et depuis A1 Espace est laissé aux boutons. |
| A12 | Poignées de segment sur la forme d'onde non atteignables au clavier | Rendues par WaveSurfer.js (module tiers, shadow DOM). 2.1.1 est respecté grâce à l'alternative : 15 boutons ±0,2 s, « fin au curseur », raccourci S. La forme d'onde a maintenant un nom accessible. |
| A7 (durée) | Notifications visibles 2,4 s seulement | Décision du responsable de garder l'affichage. Les notifications sont désormais annoncées, et les erreurs bloquantes passent par un dialogue qui ne se ferme pas seul. |

## 5. Ce qui a été vérifié en exécutant, et ce qui ne l'a pas été

**Vérifié en exécutant** (build de production, Edge 158, backend et base locaux) :
- axe-core et Lighthouse sur les 11 pages, avant et après ;
- parcours au Tab des 11 pages (92 éléments), focus visible et absence de piège, avant et après ;
- touche Espace sur un bouton, confinement du focus dans le dialogue, raccourci S, zones live des notifications et de la sauvegarde : après, et sur la version d'origine avec le même script ;
- contraste des bordures de champs et des couleurs d'état, sur les couleurs rendues ;
- affichage à 3 tailles (33 captures), sans défilement horizontal ;
- tests : `npm test` 157/157 (151 au départ + 6 ajoutés), `npm run typecheck` sans erreur, `pytest` 142/142 (backend non modifié).

**Non vérifié** :
- aucun test avec un **vrai lecteur d'écran** (NVDA, TalkBack) : les annonces sont vérifiées dans l'arbre d'accessibilité, pas écoutées ;
- **contrastes au survol** (par exemple « Se connecter » au survol) et du texte indicatif des champs vides : non mesurés ;
- message A13 « Le curseur est en dehors de l'audio » : vérifié dans le code, pas déclenché par le script après correction ;
- **sur téléphone réel** : seulement en émulation (375 px, écran tactile simulé) ;
- rien n'a été **déployé** ni **poussé** sur GitHub.

## 6. Écarts de méthode signalés

Deux constats de la première mesure étaient mal fondés. Ils sont corrigés et documentés dans [audit-avant.md](audit-avant.md) :
1. **« 4 titres h4 vides »** sur la page Analyse : faux. Le script lisait `innerText`, vide pour du contenu dans un `<details>` replié. Le constat a été retiré.
2. **Preuve de A1** : le bouton d'abord testé (« début plus tard ») était refusé par les règles métier, même à la souris. Le test a été refait avec « Supprimer », sur la version d'origine (recompilée à part, commit `d76a518`) : A1 est confirmé.

Un problème a été ajouté en cours de route : **A15**. axe le signalait déjà « à vérifier » lors de la mesure avant, mais il n'avait pas été listé.
