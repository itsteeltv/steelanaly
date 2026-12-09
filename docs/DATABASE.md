# DATABASE — base locale

État au 8 décembre 2026 (fin de Phase 1). Code : `src/data/`.

IndexedDB, base `coach-echecs`, schéma **version 2**. Une base par adresse (origine) et par navigateur.

## Magasins

| Magasin | Clé | Contenu | Index |
| --- | --- | --- | --- |
| `games` | `id` | une partie : PGN, joueurs, couleur étudiée, résultat, cause, date, cadence, ouverture, précision chess.com, lien | `player` |
| `analyses` | `[gameId, engine, depth]` | fiche légère : couleur, résumé (précision, comptes par classe, phases, coups les plus coûteux), date, marque `legacy` | `gameId` |
| `positions` | `[engine, fen, move]` | cache des évaluations (version 2) : `engine` = moteur et réseau, `fen` = position sans compteurs de coups, `move` = coup joué (UCI) ; profondeur et temps demandés, résultats des deux recherches. Non sauvegardé, jamais purgé pour l'instant | — |
| `plies` | `[gameId, engine, depth]` | les demi-coups analysés de cette analyse (évaluations, classe, meilleur coup, motif, temps) | — |
| `settings` | nom (clé externe) | valeurs diverses, voir plus bas | — |

Les types exacts sont dans `src/domain/types.ts` (`Game`, `Analysis`, `Ply`, `Summary`).

Depuis l'étape 3a (sans changement de version du schéma, les champs ajoutés sont facultatifs) :

- une analyse Stockfish 19 a pour moteur `sf19-lite` et pour profondeur la profondeur visée du profil ; elle ajoute `engineName`, `network`, `profile`, `movetime`, `depthMin`, `depthAvg` ;
- chaque demi-coup ajoute `evBest` et `evPlayed` (scores du point de vue des blancs, `{ cp }` ou `{ mate }` avec la distance), `depth`, `pvBest`, `pvPlayed` ;
- classes : `meilleur`, `excellent`, `bien` (« bon coup »), `bon` (« correct », clé historique conservée pour que les analyses à cinq classes restent lisibles sans migration), `imprecision`, `erreur`, `gaffe`. Une synthèse à cinq classes (sans `excellent` ni `bien`) est acceptée à la restauration et compte zéro pour ces classes.

Pourquoi deux magasins pour une analyse : les listes et les synthèses ne lisent que les fiches (`analyses`). Les coups (`plies`), dix à vingt fois plus lourds, ne sont lus qu'à l'ouverture d'une partie. Les positions (FEN) ne sont pas stockées avec les analyses : elles se recalculent à partir du PGN (seul le cache `positions` en contient, comme clé).

Les magasins prévus pour les phases suivantes (problèmes, tentatives, révisions, profil pédagogique) seront ajoutés par migration au moment où le code qui les utilise existera.

## Identifiants

- Partie chess.com : `cc:live/123456` ou `cc:daily/123456`, tiré de l'URL de la partie. Un PGN exporté de chess.com (en-tête `Link`) reçoit le même identifiant : pas de doublon entre la synchronisation et l'import.
- Autre PGN : `pgn:` suivi d'une empreinte des joueurs, de la date, du résultat et des coups.
- Moteur : `sf10-mv-asm` (Stockfish du 15 août 2019, réglages d'origine). Un moteur ou un réglage différent recevra un autre identifiant, donc une autre analyse, sans écraser la précédente.

## Clés de `settings`

| Clé | Valeur |
| --- | --- |
| `player` | joueur actif (pseudo en minuscules) |
| `profile:<pseudo>` | profil et classements chess.com, date de mise à jour |
| `cc:done:<pseudo>` | mois terminés déjà téléchargés (`AAAA/MM`), pour ne pas les redemander |

## Règles d'écriture

- Synchronisation chess.com : une partie déjà présente est remplacée par sa version à jour (même identifiant).
- Import PGN et restauration de sauvegarde : une partie ou une analyse déjà présente n'est **jamais** écrasée.
- Analyse : une nouvelle analyse de la même partie, au même moteur et à la même profondeur, remplace la précédente ; à une autre profondeur, elle s'ajoute.
- Affichage : pour une partie, l'analyse montrée est la plus profonde, une analyse récente passant avant une analyse reprise (`pickBest`).
- Rien dans l'application ne supprime de partie ni d'analyse. L'ancien nettoyage automatique en cas de stockage plein (défaut P0-3 de l'audit) n'existe plus.

## Migrations de schéma

`src/data/db.ts`, tableau `MIGRATIONS` : une fonction par version, appliquées dans l'ordre à l'ouverture. Pour faire évoluer le schéma, on ajoute une fonction à la fin ; on ne modifie jamais une migration déjà livrée.

## Reprise des anciennes analyses

Ancien format : `localStorage`, clés `sfa:<url de la partie>:<profondeur>`, valeur `{ color, plies, summary }` ; `sfa:user` pour le pseudo.

`src/data/legacy.ts` :

1. lecture seule des clés `sfa:` (ou du fichier produit par `public/export-analyses.html`) ;
2. validation de chaque entrée : clé reconnue, couleur, chaque coup exploitable. Une entrée invalide est écartée et listée avec sa raison ; un résumé incomplet est recalculé à partir des coups ;
3. écriture dans `analyses` et `plies`, avec `legacy: true` et sans les FEN ;
4. relecture de chaque analyse écrite et comparaison à l'original (nombre de coups, notation et classe de chaque coup, précision) ;
5. les clés d'origine ne sont ni modifiées ni supprimées. L'opération peut être relancée sans créer de doublon.

## Sauvegarde

`src/data/backup.ts`. Fichier JSON : `{ format: 'coach-echecs', schema, exportedAt, games, analyses, plies, settings }`.

À la restauration, le fichier est entièrement validé avant la première écriture (format, version de schéma, chaque partie, chaque résumé, chaque coup) : un fichier endommagé ou étranger est refusé en bloc. Une sauvegarde d'un schéma plus récent que l'application est refusée.
