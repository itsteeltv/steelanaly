# CHANGELOG

## Phase 3, étape 3e — Bilan, ré-analyse par lot, profil Expert (10 décembre 2026)

### Ajouté

- Graphique d'évaluation de la partie (chances de gain des blancs), erreurs et gaffes marquées, clic vers la position.
- Bascule de la partie, moments décisifs (erreurs et gaffes des deux camps), résumé en cinq questions, chaque réponse avec un lien vers le coup (`src/domain/analysis/review.ts`).
- Profil Expert : moteur Stockfish 19 complet (99 Mo), profondeur 24, 5 s au plus par recherche, deux moteurs au plus. Servi par l'application, copié depuis le paquet npm au lancement, non versionné.
- Écran Parties : bouton « Mettre à jour les analyses pas à jour » (ancien moteur, anciens détecteurs, profondeur inférieure au profil), par lot.

### Modifié

- Une analyse Expert dispense de relancer les profils du moteur lite de profondeur inférieure.
- Vue d'une partie : légende de certitude reformulée.

## Phase 3, étape 3d — Explications des coups (10 décembre 2026)

### Ajouté

- `src/domain/analysis/explain.ts` : explication de chaque demi-coup à partir de faits vérifiables, chacun avec un niveau de certitude (certain, probable, indicatif). Règles dans `ARCHITECTURE.md` §4.5.
- Faits certains : mat permis, mat manqué, mat inévitable, coup qui mate ou force le mat (avec la variante) ; matériel perdu ou gagné au terme de la variante du moteur, pièces nommées.
- Détecteurs de motifs (probables) : fourchette, clouage, enfilade, attaque et échec à la découverte, pièce sans défense ou mal défendue, mat du couloir. Cherchés dans la réfutation d'une faute, dans le meilleur coup manqué, et dans un bon coup.
- Faute sans raison identifiée : explication indicative (« le moteur préfère… »), qui dit que l'application ne sait pas nommer l'écart au lieu d'en inventer une.
- Vue d'une partie : liste des faits avec leur niveau de certitude, légende des niveaux, piste de travail sur tes propres fautes.
- Bouton « Mettre à jour l'analyse » pour les analyses Stockfish 19 faites avant cette étape (les calculs du moteur sont relus, pas refaits).
- `npm run explain` : mesure sur le jeu de référence, rapport dans `tests/calibration/explain-report.md`.

### Modifié

- Motif enregistré pour chaque faute (mat permis, mat manqué, matériel perdu, gain manqué) : établi par les variantes du moteur au lieu de l'heuristique « une pièce est prise juste après ». Libellés : « Matériel perdu » (au lieu de « Tu laisses du matériel en prise »), « Mat forcé permis », « Mat forcé manqué », « Gain de matériel manqué ».
- Conseils : la rubrique « Pourquoi » devient « Constat » et ne contient plus que ce qui est mesuré ; « Comment corriger » devient « Piste de travail ».
- Une analyse enregistre la version de ses détecteurs (`detectors`) ; à profondeur suffisante, la plus récente est affichée.

### Corrigé

R-1 (motif d'erreur par heuristique grossière), R-2 (causes psychologiques non vérifiables présentées comme des raisons).

## Phase 3, étape 3c — Calibrage de la classification (9 décembre 2026)

### Ajouté

- Jeu de référence (`tests/reference/`) : 11 lignes théoriques, 5 miniatures à coups certains, 12 parties réelles publiques.
- `npm run calibrate` : analyse le jeu aux profils standard et approfondi et vérifie les critères ; rapport dans `tests/calibration/report.md`.
- `docs/CALIBRATION.md` : sources, méthode, résultats, décisions.
- Règles des mats de Lichess : un mat forcé laissé ou perdu est classé selon leurs règles.
- Légende : excellent, bon coup et correct sont signalés comme indicatifs.

### Modifié

- Seuils figés : meilleur coup sous 2 points de perte, excellent de 2 à 3, bon coup de 3 à 4, correct de 4 à 5, imprécision de 5 à 10, erreur de 10 à 15, gaffe à 15 ou plus (auparavant 0,5 / 1,5 / 3 et gaffe à 20).
- Précision d'une partie : calcul de Lichess (moyenne pondérée par la volatilité et moyenne harmonique). La précision de plusieurs parties est la moyenne de leurs précisions, pondérée par le nombre de coups.
- Seuil de stabilité de la Phase 3 : il porte sur les niveaux de faute (ta décision).

### Corrigé

R-4 (seuils non calibrés), R-5 (précision sur la perte moyenne). Affirmation erronée de l'audit sur les seuils de Lichess, rectifiée dans `KNOWN_ISSUES.md`.


## Phase 3, étape 3b — Cache de positions et reprise (9 décembre 2026)

### Ajouté

- Cache des évaluations dans la base (magasin `positions`, schéma version 2) : clé moteur et réseau, position sans compteurs de coups, coup joué. Chaque demi-coup calculé y est écrit aussitôt.
- Reprise : une analyse interrompue (bouton Arrêter, rechargement, fermeture de l'onglet) relit au redémarrage tout ce qui était déjà calculé. Le message de fin indique combien de demi-coups ont été repris.
- Partage entre parties : une ouverture déjà analysée n'est pas recalculée quand le même coup est joué dans la même position.

### Règles

- Une entrée ne sert que si elle a été calculée au moins aussi profondément et aussi longtemps que le profil demandé ; le meilleur coup et le coup joué y viennent toujours de la même recherche.
- Un calcul moins exigeant n'écrase pas un calcul plus exigeant.
- Le cache n'entre pas dans la sauvegarde : il se recalcule.


## Phase 3, étape 3a — Nouveau moteur (9 décembre 2026)

Branche `phase-1`, à la suite du commit `85ba29e`.

### Ajouté

- Stockfish 19 lite (mono-thread, 1,8 Mo) servi par l'application depuis `public/engine/` : l'analyse fonctionne hors ligne.
- Groupe de moteurs (moitié des cœurs, de 1 à 4) avec file à priorités, annulation, délai maximal par demi-coup, remplacement d'un moteur bloqué ou planté et une relance de la tâche.
- Profils d'analyse : rapide (profondeur 12, 100 ms max), standard (16, 300 ms), approfondi (20, 2 s), personnalisé. La profondeur réellement atteinte est enregistrée et affichée.
- Sept classes : meilleur, excellent, bon coup, correct, imprécision, erreur, gaffe. Seuils provisoires.
- Chaque analyse enregistre le nom du moteur, son réseau, le profil, la profondeur visée et atteinte ; chaque demi-coup, les deux évaluations (point de vue des blancs, mats avec leur distance), la profondeur et les deux variantes.
- Une partie analysée avec l'ancien moteur affiche un avertissement et un bouton « Ré-analyser ».
- Tests du moteur réel sous Node (`tests/engine/`).

### Modifié

- Le coup joué est comparé au meilleur coup depuis la même position et à la même profondeur (recherche normale, puis recherche restreinte au coup joué). Un « meilleur coup » ne peut plus afficher de perte.
- « Meilleur coup » couvre aussi un coup à moins de 0,5 point de probabilité de gain du premier choix du moteur.
- L'analyse d'une partie répartit ses demi-coups entre les moteurs du groupe.
- Une analyse Stockfish 19 est affichée de préférence à une analyse de l'ancien moteur, même plus profonde.
- `stockfish` (paquet npm, pour les tests) et `@types/node` ajoutés en dépendances de développement.

### Corrigé

P0-1 (moteur de 2019 biaisé par `Contempt`), P0-2 (évaluations avant et après issues de deux recherches), P1-5 (un seul Worker, ni délai ni reprise sur erreur), P1-6 (moteur téléchargé depuis un CDN), R-7 (distance du mat perdue), R-4 en partie (sept classes ; seuils encore à calibrer).


## Phase 1 — Architecture et fondations (8 décembre 2026)

Branche `phase-1`. État de départ : commit `527f38c`.

### Ajouté

- Base locale IndexedDB (schéma version 1, migrations) : les parties et les analyses sont conservées et consultables hors ligne.
- Import de fichiers PGN (un ou plusieurs, plusieurs parties par fichier) : validation de chaque partie, détection des doublons, rapport des parties refusées avec la raison.
- Sauvegarde complète téléchargeable et restauration sans écrasement.
- Reprise des analyses de l'ancienne version : détection à la même adresse, ou fichier produit par la page autonome `public/export-analyses.html`. Vérification par relecture ; les données d'origine ne sont pas touchées.
- Navigation par écrans : Accueil, Statistiques, Parties, vue d'une partie, Paramètres. États vides, de chargement et d'erreur sur chaque écran ; page « introuvable ».
- Bouton « Analyser cette partie » dans la vue d'une partie.
- Avertissement visible sur les limites du moteur actuel.
- Tests : 57 unitaires et d'intégration, un parcours de bout en bout de 50 vérifications.

### Modifié

- Pile technique : Vite, TypeScript strict, Preact, Vitest. chess.js vient de npm (plus de copie dans `vendor/`).
- Code découpé en `src/domain`, `src/engine`, `src/data`, `src/services`, `src/ui`.
- La période « N mois » compte des mois calendaires ; les mois terminés déjà téléchargés ne sont pas redemandés.
- La synthèse des parties analysées est calculée à partir des fiches, sans relire tous les coups.
- La liste des parties annonce le nombre réel et propose « afficher plus » au lieu de couper à 300 lignes.
- L'analyse continue quand on change d'écran.
- Le titre devient « Analyseur de parties d'échecs » (les PGN ne viennent plus seulement de chess.com).
- Lancement : `npm run dev`, adresse fixe `http://localhost:5173`.

### Corrigé

- Stockage plein : plus aucun effacement automatique des analyses.
- Nom d'ouverture tronqué quand l'adresse chess.com contient une suite de coups.
- Lien vers la partie d'origine : seules les adresses `https` sont acceptées ; les valeurs venues de l'API sont échappées.

### Inchangé volontairement

- Le moteur, la classification des coups, les textes de conseil et l'apparence : Phases 3 et 2. Voir `KNOWN_ISSUES.md`.

### Supprimé

- `app.js`, `engine.js`, `metrics.js`, `style.css`, `test.mjs`, `vendor/chess.js` à la racine : remplacés par leur équivalent dans `src/` et `tests/`. Les originaux restent dans le commit `527f38c`.

## Phase 0 — Audit (8 décembre 2026)

Audit du code, mesures du moteur, analyse de la maquette (fichier vide). Aucun fichier applicatif modifié. Documents : `AUDIT.md`, `FIGMA_ANALYSIS.md`, `FEATURES.md`, `ARCHITECTURE.md`, `ROADMAP.md`.
