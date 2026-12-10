# TESTING — tests

État au 10 décembre 2026 (fin de Phase 3).

## Commandes

| Commande | Ce qu'elle vérifie | Durée | Réseau |
| --- | --- | --- | --- |
| `npm test` | tests unitaires, d'intégration et du moteur réel (Vitest) | ≈ 5 s | non |
| `npm run check` | typage TypeScript strict | quelques secondes | non |
| `npm run build` | typage puis construction de la version optimisée | quelques secondes | non |
| `npm run calibrate` | calibrage de la classification sur le jeu de référence, avec le vrai moteur ; écrit `tests/calibration/report.md` | ≈ 15 à 20 min | non |
| `npm run explain` | explications des fautes sur les miniatures et les parties réelles du jeu de référence, avec le vrai moteur ; invariants et échantillon à relire dans `tests/calibration/explain-report.md` | quelques minutes | non |
| `npm run test:e2e` | l'application réelle dans Chrome, de bout en bout | 1 à 2 min | oui |

Dernier passage (10 décembre 2026, fin de Phase 3) : 163 tests unitaires, d'intégration et du moteur réussis (moteur complet compris), typage sans erreur, construction réussie, 65 vérifications de bout en bout sur 65, dont une analyse Expert réelle dans Chrome. `npm run explain` sans anomalie (étape 3d). Le calibrage (9 décembre) n'a pas été relancé : la classification n'a pas changé. Un passage de bout en bout a échoué une fois sur une attente trop tôt satisfaite (style d'erreur resté sur le message d'état) : défaut du test, corrigé.

## Tests unitaires — `tests/unit/`

| Fichier | Objet |
| --- | --- |
| `review.test.ts` | courbe des chances de gain, bascule (dernière position tenable du perdant, redressement passager, partie décidée hors de l'échiquier, nulle), moments décisifs, cinq questions sur le mat du berger vu des deux camps |
| `explain.test.ts` | détecteurs de motifs sur des positions construites (fourchette, clouage, enfilade, découverte, échec à la découverte, pièce sans défense ou mal défendue, mat du couloir), avec leurs cas négatifs ; bilan matériel d'une variante (prises en suspens, reprise à valeur égale, variante illisible) ; explication complète d'un coup : mat permis, coup qui mate, mat manqué, mat inévitable, matériel perdu, gain manqué, bon coup tactique, reprise qui n'est pas un gain, reprise oubliée, faute sans raison identifiable (indicatif), ancien moteur. Contrôle par mutation : sécurité de la fourchette, reprise en suspens, coup précédent ignoré, chacun fait échouer un test |
| `metrics.test.ts` | seuils des sept classes figés, règles des mats, précision par coup et par partie, conversion des scores, pourcentage de gain, classification, précision, phases, horloges, nom d'ouverture, cadence, synthèse d'une partie, fusion de synthèses, validation d'une synthèse externe, conseils |
| `stats.test.ts` | agrégation des résultats, choix de l'analyse affichée, partie déjà analysée ou non |
| `pgn.test.ts` | découpage d'un fichier PGN, point de vue, validation, coups illégaux, résultat absent, doublons, identifiants |
| `chesscom.test.ts` | identifiant de partie, conversion d'une partie de l'API, mois à télécharger (mois calendaires, mois déjà faits) |

## Jeu de référence et calibrage — `tests/reference/`, `tests/calibration/`

`tests/reference/reference.ts` : 11 lignes théoriques d'ouverture, 5 miniatures dont certains coups ont une classe certaine (un coup qui mate ou force le mat est le meilleur ; un coup qui laisse un mat forcé dans une position non perdue est une gaffe), et 12 parties réelles publiques (`real-games.pgn`). `tests/unit/reference.test.ts` vérifie que chaque partie est légale et que chaque coup attendu existe.

`npm run calibrate` analyse tout le jeu aux profils standard et approfondi et vérifie, pour les seuils de l'application : aucun coup théorique classé faute, aucun coup certain mal classé, et le seuil de stabilité (85 % de coups de même classe, 90 % des erreurs et gaffes confirmées). Il n'est pas lancé par `npm test` (trop long). Méthode et résultats : `docs/CALIBRATION.md`.

`npm run explain` analyse les miniatures et les parties réelles au profil standard, explique chaque demi-coup et vérifie : chaque demi-coup avec variantes reçoit une explication, chaque faute au moins un fait, aucun coup sans faute ne reçoit d'explication indicative, le motif enregistré par l'analyse est celui de l'explication, aucun texte mal formé. Le rapport donne la répartition des niveaux de certitude et la liste de toutes les erreurs et gaffes avec leur explication, à relire.

## Tests du moteur — `tests/engine/engine.test.ts`

Le vrai Stockfish 19 lite (paquet npm `stockfish`), chargé sous Node par `tests/engine/node-engine.ts`, à travers la même interface que le Worker de l'application.

| Objet | Vérification |
| --- | --- |
| Protocole UCI | nom et réseau du moteur ; mat en un (coup, score avec distance, profondeur) ; recherche restreinte au coup joué ; interruption rapide, moteur réutilisable ensuite |
| Groupe de moteurs | ordre de la file à priorités ; moteur bloqué remplacé et tâche relancée une fois ; échec après deux délais dépassés ; tâche annulée retirée de la file (ces trois derniers avec un faux moteur qui ne répond pas, seul moyen de provoquer un blocage) |
| Analyse d'une partie | mat du berger : `3...Cf6` gaffe avec motif « mat », `4.Dxf7#` meilleur coup ; aucun « meilleur coup » avec une perte ; ligne théorique de l'Espagnole fermée sans aucune faute au profil standard ; interruption |
| Cache et reprise | deuxième analyse entièrement relue du cache, sans tâche moteur et avec le même résultat ; clé indépendante des compteurs de coups ; un calcul plus profond sert un profil moins exigeant, pas l'inverse ; une analyse interrompue reprend exactement les demi-coups déjà écrits. Contrôle par mutation : lecture du cache désactivée, puis règle de profondeur supprimée, chaque fois un test échoue |
| Fichiers servis | `public/engine/` identique au paquet installé |
| Profil Expert | le moteur complet s'identifie, trouve le mat en un, son réseau diffère de celui du lite ; Expert utilise le moteur complet, les autres profils le lite |

L'analyse du mat du berger vérifie aussi l'explication tirée des variantes réelles du moteur (« Après Nf6, les Blancs matent en 1 : 4.Qxf7#. », certain).

Les résultats du moteur dépendent du plafond de temps, donc de la machine. Les vérifications portent sur des écarts nets (mat, ligne théorique) pour ne pas dépendre de la vitesse.

## Tests d'intégration — `tests/integration/data.test.ts`

Sur une vraie implémentation d'IndexedDB en mémoire (`fake-indexeddb`), une base neuve par test : passage d'une base version 1 à la version 2 sans perte, cache de positions (par moteur et par coup, absent de la sauvegarde), enregistrement et relecture des parties, séparation fiche / coups, réglages, lecture, conversion et migration des anciennes analyses (y compris entrées invalides et relance), sauvegarde et restauration (aller-retour, non-écrasement, fichiers refusés sans écriture partielle), synchronisation chess.com avec un réseau simulé.

Le réseau est le seul élément simulé (fonction `fetchJson` injectée). Le reste est le code réel.

## Test de bout en bout — `tests/e2e/run.mjs`

Un script Node sans dépendance supplémentaire : il démarre l'application avec Vite, lance Chrome sans fenêtre et le pilote par le protocole DevTools. Il utilise le vrai moteur et la vraie API chess.com.

Parcours vérifiés : états vides, explication d'une gaffe (mat du berger importé), graphique d'évaluation (clic vers une position), cinq questions et lien « voir le coup », moments décisifs, bouton de mise à jour par lot, profil Expert (moteur complet servi par l'application, analyse réelle d'une partie dans Chrome), adresse inconnue, pseudo inexistant, synchronisation, persistance après rechargement et sans accès à chess.com, statistiques, filtres, analyse d'une partie, non-recalcul, vue d'une partie (boutons, clavier, retournement, clic sur un coup), interruption d'une analyse et navigation pendant l'analyse, reprise après rechargement, import PGN (valide, illégal, doublon), détection et reprise d'anciennes analyses, sauvegarde et restauration, outil d'export autonome, affichage mobile, absence d'erreur dans la console.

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
- La justesse des explications sur des parties réelles n'a pas de vérité de référence automatique : elle se juge à la relecture de `tests/calibration/explain-report.md`.
- Accessibilité : pas de contrôle automatique (Phase 2).
