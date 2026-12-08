# Avancement

État au 8 décembre 2026.

## Où on en est

| Phase | Contenu | Statut |
| --- | --- | --- |
| 0 | Audit et préparation | ✅ terminée et validée |
| 1 | Architecture et fondations | ✅ terminée, **en attente de ta validation** |
| 3 | Analyseur (nouveau moteur, classification fiable) | ⏳ prochaine |
| 2 | Interface (refonte, sans Figma) | à faire |
| 4 | Statistiques avancées | à faire |
| 5 | Problèmes | à faire |
| 6 | Leçons et répétition espacée | à faire |
| 7 | Robots | à faire |
| 8 | Entraîneur | à faire |
| 9 | Intelligence pédagogique | à faire |
| 10 | Finalisation | à faire |

Ordre retenu : 0 → 1 → 3 → 2 → 4 → 5 → 6 → 7 → 8 → 9 → 10. Le moteur passe avant l'interface, parce que tout le reste (statistiques, bilan, exercices) repose sur la fiabilité de l'analyse.

## Les 8 modules

| Module | Avancement |
| --- | --- |
| 1. Statistiques avancées | ≈ 25 % : score, V/N/D, couleur, ouvertures, causes de fin de partie |
| 2. Explications des coups | ≈ 20 % : évaluation avant/après, meilleur coup, réponse adverse |
| 3. Bilan interactif | ≈ 30 % : cartes, phases, coups les plus coûteux |
| 4. Jouer avec l'entraîneur | 0 % |
| 5. Robots | 0 % |
| 6. Leçons | 0 % |
| 7. Problèmes | 0 % |
| 8. Cours et répétition espacée | 0 % |
| Profil pédagogique | ≈ 5 % : conseils isolés, sans mémoire |
| Socle (données, import, navigation) | ≈ 60 % |

Ces pourcentages sont des ordres de grandeur, pas des mesures.

## Fait en Phase 1

- Parties et analyses conservées dans le navigateur, consultables hors ligne.
- Import de fichiers PGN, avec validation, détection des doublons et rapport des parties refusées.
- Sauvegarde complète téléchargeable, restauration sans écrasement.
- Reprise des analyses de l'ancienne version, sans toucher aux données d'origine.
- Navigation par écrans : Accueil, Statistiques, Parties, vue d'une partie, Paramètres.
- Tout ce que faisait l'ancienne version est conservé.
- Code réorganisé (Vite, TypeScript, Preact), dépôt git local.

Vérifié : 57 tests unitaires et d'intégration, 50 vérifications de bout en bout dans Chrome, typage et construction sans erreur.

## Ce qui n'est pas encore bon

- Le moteur est toujours celui de 2019 : il signale des fautes à tort. Les analyses seront à refaire après la Phase 3.
- L'analyse demande une connexion (moteur téléchargé à chaque session).
- L'apparence est celle d'origine.
- La reprise des anciennes analyses n'a été testée que sur des données d'essai, pas sur les tiennes.

## En attente de ta part

1. Essayer l'application : `npm run dev`, puis ouvrir `http://localhost:5173`.
2. Reprendre tes anciennes analyses (marche à suivre dans `docs/PROJECT.md`).
3. Valider la Phase 1 pour lancer la Phase 3.
4. Me dire si je peux enregistrer la Phase 1 dans git (rien n'est encore enregistré sur la branche `phase-1`).

## Pour le détail

| Fichier | Contenu |
| --- | --- |
| `docs/ROADMAP.md` | plan complet et journal |
| `docs/FEATURES.md` | état de chaque fonction |
| `docs/KNOWN_ISSUES.md` | défauts connus |
| `docs/CHANGELOG.md` | changements par phase |
| `docs/TESTING.md` | tests et commandes |
