# Avancement

État au 9 décembre 2026.

## Où on en est

| Phase | Contenu | Statut |
| --- | --- | --- |
| 0 | Audit et préparation | ✅ terminée et validée |
| 1 | Architecture et fondations | ✅ terminée et validée |
| 3 | Analyseur (nouveau moteur, classification fiable) | ⏳ en cours : étapes 3a, 3b et 3c sur 5 faites |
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
| 2. Explications des coups | ≈ 40 % : moteur fiable, comparaison dans la même position, sept classes calibrées |
| 3. Bilan interactif | ≈ 30 % : cartes, phases, coups les plus coûteux |
| 4. Jouer avec l'entraîneur | 0 % |
| 5. Robots | 0 % |
| 6. Leçons | 0 % |
| 7. Problèmes | 0 % |
| 8. Cours et répétition espacée | 0 % |
| Profil pédagogique | ≈ 5 % : conseils isolés, sans mémoire |
| Socle (données, import, navigation, moteur) | ≈ 70 % |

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

## Fait en Phase 3 (étape 3a)

- Nouveau moteur Stockfish 19, embarqué : l'analyse marche sans connexion.
- Plusieurs moteurs en parallèle : une partie s'analyse plus vite.
- Le coup joué est comparé au meilleur coup depuis la même position : fini le « meilleur coup » qui perd des points.
- Sept classes de coups, profils rapide / standard / approfondi / personnalisé, profondeur atteinte affichée.
- Sur une partie de Carlsen : ouverture à 3 centipions perdus par coup et aucune faute d'ouverture (ancien moteur : 93, et 1.d4 « imprécision »).

## Fait en Phase 3 (étape 3b)

- Une analyse arrêtée (ou un onglet fermé) reprend là où elle s'était arrêtée.
- Les positions déjà calculées ne sont plus recalculées, même d'une partie à l'autre (ouvertures communes).

## Fait en Phase 3 (étape 3c)

- Classification calibrée sur 1 291 demi-coups de référence : aucun coup d'ouverture théorique compté comme faute, aucun coup certain mal classé, fautes stables à 94 % entre deux profondeurs.
- Seuils de faute de Lichess (vérifiés dans leur code source) et leurs règles pour les mats.
- Précision calculée comme Lichess.
- Excellent, bon coup et correct : indicatifs (le moteur lui-même hésite à ce niveau), ta décision.

## Ce qui n'est pas encore bon

- Les explications « Pourquoi » restent les anciens textes génériques (3d).
- Les analyses de l'ancien moteur restent affichées tant que tu ne ré-analyses pas la partie (bouton dans la vue d'une partie).
- La reprise des anciennes analyses n'a été testée que sur des données d'essai, pas sur les tiennes.
- L'apparence est celle d'origine (Phase 2).

## En attente de ta part

1. Relire `docs/CALIBRATION.md` (sources, mesures, tes deux décisions).
2. Valider l'étape 3c pour passer à la 3d (détecteurs de motifs et explications vérifiables).

## Pour le détail

| Fichier | Contenu |
| --- | --- |
| `docs/ROADMAP.md` | plan complet et journal |
| `docs/FEATURES.md` | état de chaque fonction |
| `docs/KNOWN_ISSUES.md` | défauts connus |
| `docs/CHANGELOG.md` | changements par phase |
| `docs/TESTING.md` | tests et commandes |
