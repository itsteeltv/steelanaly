# TESTING — tests

État au 8 décembre 2026 (fin de Phase 1).

## Commandes

| Commande | Ce qu'elle vérifie | Durée | Réseau |
| --- | --- | --- | --- |
| `npm test` | tests unitaires et d'intégration (Vitest) | ≈ 1 s | non |
| `npm run check` | typage TypeScript strict | quelques secondes | non |
| `npm run build` | typage puis construction de la version optimisée | quelques secondes | non |
| `npm run test:e2e` | l'application réelle dans Chrome, de bout en bout | 1 à 2 min | oui |

Dernier passage (8 décembre 2026) : 57 tests unitaires et d'intégration réussis, typage sans erreur, construction réussie, 50 vérifications de bout en bout sur 50.

## Tests unitaires — `tests/unit/`

| Fichier | Objet |
| --- | --- |
| `metrics.test.ts` | conversion des scores, pourcentage de gain, classification, précision, phases, horloges, nom d'ouverture, cadence, synthèse d'une partie, fusion de synthèses, validation d'une synthèse externe, conseils |
| `stats.test.ts` | agrégation des résultats, choix de l'analyse affichée, partie déjà analysée ou non |
| `pgn.test.ts` | découpage d'un fichier PGN, point de vue, validation, coups illégaux, résultat absent, doublons, identifiants |
| `chesscom.test.ts` | identifiant de partie, conversion d'une partie de l'API, mois à télécharger (mois calendaires, mois déjà faits) |

## Tests d'intégration — `tests/integration/data.test.ts`

Sur une vraie implémentation d'IndexedDB en mémoire (`fake-indexeddb`), une base neuve par test : enregistrement et relecture des parties, séparation fiche / coups, réglages, lecture, conversion et migration des anciennes analyses (y compris entrées invalides et relance), sauvegarde et restauration (aller-retour, non-écrasement, fichiers refusés sans écriture partielle), synchronisation chess.com avec un réseau simulé.

Le réseau est le seul élément simulé (fonction `fetchJson` injectée). Le reste est le code réel.

## Test de bout en bout — `tests/e2e/run.mjs`

Un script Node sans dépendance supplémentaire : il démarre l'application avec Vite, lance Chrome sans fenêtre et le pilote par le protocole DevTools. Il utilise le vrai moteur et la vraie API chess.com.

Parcours vérifiés : états vides, adresse inconnue, pseudo inexistant, synchronisation, persistance après rechargement et sans accès à chess.com, statistiques, filtres, analyse d'une partie, non-recalcul, vue d'une partie (boutons, clavier, retournement, clic sur un coup), interruption d'une analyse et navigation pendant l'analyse, import PGN (valide, illégal, doublon), détection et reprise d'anciennes analyses, sauvegarde et restauration, outil d'export autonome, affichage mobile, absence d'erreur dans la console.

Réglages :

- `E2E_USER=pseudo` : compte public utilisé (par défaut un compte public très actif) ;
- `CHROME_PATH=...` : chemin de Chrome ou d'Edge s'il n'est pas trouvé.

Le script se présente à chess.com comme un client de test (`chess-app-e2e-test/0.1`) : l'API refuse le navigateur sans fenêtre anonyme. Les captures d'écran sont écrites dans `tests/e2e/captures/` (non versionné).

Ce test dépend du réseau et de l'activité du compte choisi : un échec peut venir de l'extérieur. Il se relance tel quel.

## Méthode

- Le test est écrit avant le code, et on le voit échouer pour la bonne raison avant d'écrire le code.
- Contrôle par mutation sur les points sensibles (synchronisation, sauvegarde, migration) : on casse volontairement le code et on vérifie qu'un test échoue.
- Une fonction n'est pas déclarée terminée tant que `npm test`, `npm run check` et `npm run test:e2e` ne passent pas tous.

## Non couvert aujourd'hui

- Les composants d'écran n'ont pas de tests unitaires : ils sont couverts par le test de bout en bout.
- Firefox et Safari ne sont pas testés automatiquement.
- La qualité des évaluations du moteur n'est pas testée : c'est l'objet de la Phase 3 (positions de référence).
- Accessibilité : pas de contrôle automatique (Phase 2).
