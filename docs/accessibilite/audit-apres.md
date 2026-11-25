# Audit d'accessibilité — mesure APRÈS corrections

- **Version auditée** : branche `accessibilite`, commit `b7dd482`, build de production (`next build` + `next start`)
- **Date** : 25 novembre 2026
- **Référentiel, environnement, pages, compte** : identiques à la [mesure avant](audit-avant.md) (WCAG 2.1 AA, Edge 158.0.4370.33, 11 pages, même session de test GEN 1 remise dans le même état par `preparer-session.mjs`).
- **Outils** : les mêmes scripts que pour la mesure avant ([outils/](outils/)), avec `apres` en argument.

Deux tests du script clavier ont été corrigés entre les deux mesures : le choix du bouton testé pour Espace, et la lecture des zones live. Pour que la comparaison reste juste, la version finale du script a aussi été passée sur la version d'origine : résultats dans [mesures/avant-controle/clavier.json](mesures/avant-controle/clavier.json).

## 1. Scores

| Page | Lighthouse avant | Lighthouse après | axe avant : règles (occurrences) | axe après | Focus invisible après | Piège clavier après |
|---|---|---|---|---|---|---|
| Connexion | 100 | 100 | 0 | 0 | 0 / 3 | non |
| Accueil | 100 | 100 | 0 | 0 | 0 / 10 | non |
| Éditeur | 98 | **100** | 0 | 0 | 0 / 38 | non |
| Mon travail | 100 | 100 | 0 | 0 | 0 / 4 | non |
| Téléchargement | 100 | 100 | 0 | 0 | 0 / 6 | non |
| Analyse | 98 | **100** | 0 | 0 | 0 / 7 | non |
| Admin | 100 | 100 | 0 | 0 | 0 / 7 | non |
| Admin — avancement | 100 | 100 | 0 | 0 | 0 / 4 | non |
| Admin — compétition | 100 | 100 | 0 | 0 | 0 / 2 | non |
| Admin — versions | 96 | **100** | 1 (6) | **0** | 0 / 8 | non |
| Admin — alignement | 100 | 100 | 0 | 0 | 0 / 3 | non |

Sources : [mesures/apres/lighthouse.json](mesures/apres/lighthouse.json), [mesures/apres/axe.json](mesures/apres/axe.json), [mesures/apres/clavier.json](mesures/apres/clavier.json). Rapports HTML et captures : [mesures/apres/lighthouse/](mesures/apres/lighthouse/).

## 2. Vérification de chaque problème

| N° | Problème (avant) | Correction | Mesure après | Statut |
|---|---|---|---|---|
| A1 | Espace sur un bouton lance l'audio et n'active pas le bouton | Espace laissé au navigateur quand un bouton, lien ou liste a le focus | « Supprimer le segment 3 » + Espace : 3 → 2 segments, pas de lecture. Version d'origine, même test : 3 → 3, lecture lancée | **Corrigé** |
| A2 | Le focus sort du dialogue modal | `useFocusTrap` sur les 2 dialogues, focus rendu à la fermeture | 4 Tab dans le dialogue : le focus reste sur « Compris » (seul élément). Version d'origine : il sort dès le 1er Tab | **Corrigé** |
| A3 | Bordure des champs à 1,26:1 | Couleur `control` `#6b7385` sur les champs et listes | 10/10 champs à 3,55:1 sur le fond environnant (`contrastes.json`) | **Corrigé** |
| A4 | Rouge d'erreur à 3,96:1 | `err` `#ff6b5e` | 7,52:1 sur bg, 6,04:1 sur panel, 5,42:1 sur panel2 ; axe 0 violation sur Versions | **Corrigé** |
| A5 | Listes nommées « book » / « chapter » | `aria-label` retirés, libellé visible utilisé | Noms mesurés : « Livre (39) », « Chapitre » ; test vitest-axe | **Corrigé** |
| A6 | Libellés techniques en anglais | « Texte du segment N », « Supprimer le segment N », `aria-label` retirés des éléments sans rôle | Liste des noms dans `clavier.json` → `libellesSegments` ; axe « à vérifier » `aria-prohibited-attr` : 8 → 0 sur l'éditeur | **Corrigé** |
| A7 | Notifications non annoncées | Zones live permanentes (status / alert) | « Segment créé » présent dans une zone `role="status"` `aria-live="polite"` | **Corrigé** (annonce). Durée d'affichage inchangée, voir § 3 |
| A8 | État de sauvegarde non annoncé | Zone live dédiée, texte sr-only | « Sauvegardé » annoncé après la sauvegarde automatique | **Corrigé** |
| A9 | Raccourcis à une touche sans désactivation | — | Inchangé | **Non corrigé**, décision du responsable (§ 3) |
| A10 | Même titre sur 11 pages | Métadonnées par route | 11 titres distincts, ex. « Bǐbɛ́mɛ 1 — Éditeur — Fongbe Dataset Studio » | **Corrigé** |
| A11 | Saut h1 → h3 | Éditeur et Analyse : un niveau remonté | Éditeur : H1 puis H2 « Segments » ; Analyse : H1, H2, H3 ; Lighthouse `heading-order` réussi | **Corrigé** |
| A12 | Forme d'onde sans nom ; poignées inaccessibles au clavier | Nom accessible avec les raccourcis | `role="group"` + nom ; poignées toujours non focalisables, alternative de 15 boutons | **Partiel** (§ 3) |
| A13 | Messages en anglais | Messages traduits à l'affichage | « Le curseur est en dehors de l'audio », etc. | **Corrigé** (vérifié dans le code, non déclenché par le script après correction) |
| A14 | Émojis lus dans les titres | 19 émojis en `aria-hidden` | Les titres de `clavier.json` contiennent encore l'émoji (`textContent`), mais il est exclu de l'arbre d'accessibilité | **Corrigé** |
| A15 | `aria-label` interdit sur l'adresse du compte (10 pages), relevé par axe en « à vérifier » avant, mais pas listé dans la mesure avant | Contexte en texte sr-only | axe « à vérifier » `aria-prohibited-attr` : 10 → 0 | **Corrigé** |

**Non-régression** : 92 éléments atteints au Tab avant et après sur les 11 pages, focus visible sur tous, aucun piège ; 0 défilement horizontal sur 33 affichages (bureau, zoom 200 %, téléphone 375 px) ; captures dans [mesures/apres/captures/](mesures/apres/captures/).

**Éléments encore « à vérifier » pour axe** (1 par page au plus) : contraste de flèches décoratives (←, →, ☐) et de champs vides avec texte indicatif, qu'axe ne sait pas évaluer seul. Ces flèches sont `aria-hidden` ou purement décoratives ; le texte indicatif « Coller le texte correspondant… » utilise la couleur `muted` (4,9:1 sur panel2 d'après le thème, non mesuré dans le champ).

## 3. Problèmes restants et raisons

| N° | Ce qui reste | Pourquoi |
|---|---|---|
| A9 | S, W, Espace et flèches restent actifs sur toute la page de l'éditeur, sans option pour les couper (WCAG 2.1.4, niveau A). | Décision du responsable du projet : outil métier interne, utilisé par des transcripteurs formés, pour qui ces raccourcis sont le cœur du travail. Les risques sont limités par les exclusions existantes : rien dans les champs de saisie, Espace laissé aux boutons depuis A1, aucun raccourci avec Ctrl, Alt ou Cmd. **L'application reste non conforme sur ce critère.** |
| A12 | Les poignées des segments sur la forme d'onde ne sont pas atteignables au clavier. | Elles sont dessinées par WaveSurfer.js dans un shadow DOM. Le critère 2.1.1 est respecté par l'alternative : 15 boutons de réglage ±0,2 s, « fin au curseur » et le raccourci S. Rendre les poignées focalisables demanderait de modifier le module tiers. |
| A7 (durée) | Les notifications visuelles disparaissent toujours après 2,4 s. | Décision du responsable : garder l'affichage actuel. L'annonce vocale est en place, et les erreurs bloquantes passent par un dialogue qui ne se ferme pas seul. |
| — | Aucun test avec un vrai lecteur d'écran (NVDA, TalkBack). | Hors de portée de cette session. Les annonces sont vérifiées dans l'arbre d'accessibilité (rôles, zones live, noms), pas écoutées. |
| — | Contraste au survol de « Se connecter » (texte blanc sur `#4b8bff`) non mesuré. | Les outils mesurent l'état au repos. À contrôler à la main. |
