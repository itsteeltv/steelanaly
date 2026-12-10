# ROADMAP — plan de développement

État au 10 décembre 2026.

| Phase | Statut |
| --- | --- |
| 0 — Audit et préparation | terminée, validée le 8 décembre 2026 |
| 1 — Architecture et fondations | terminée, validée le 9 décembre 2026 (commit `85ba29e`) |
| 3 — Analyseur d'échecs | **terminée**, en attente de ta validation : étapes 3a à 3d validées, 3e faite |
| 2, 4 à 10 | non commencées |

Aucune phase ne démarre sans ta validation de la précédente.

## Règles du projet (résumé du cahier des charges)

À relire en début de chaque session.

- Pas de fonctionnalité factice, pas de bouton sans action, pas de statistique inventée, pas de faux résultat d'analyse.
- Aucune explication échiquéenne non vérifiée présentée comme certaine.
- Aucune fonctionnalité existante supprimée sans justification ; aucune donnée existante perdue.
- Aucune ressource propriétaire de chess.com copiée.
- Interface : conçue sans Figma, par ta décision du 8 décembre 2026 (le cahier des charges prévoyait la maquette Figma comme référence ; le fichier fourni est vide). Le fichier Figma d'origine n'est ni modifié ni supprimé.
- Une fonctionnalité n'est terminée que si elle fonctionne, est testée et est documentée.
- Confirmation obligatoire avant : suppression de données, opération destructive, remplacement d'architecture sans migration, paramètres système, service payant, publication ou déploiement, modification du fichier Figma d'origine.

Le cahier des charges complet n'est pas dans le dépôt : il n'existe que dans la conversation du 8 décembre 2026. À enregistrer dans `docs/PROJECT.md` au début de la Phase 1.

## Changements d'ordre par rapport au plan initial

| Changement | Raison |
| --- | --- |
| La Phase 3 (moteur) passe avant la Phase 2 (interface) | le moteur est le défaut le plus grave et ne dépend d'aucun écran. Tant qu'il n'est pas fiable, les statistiques, le bilan et les exercices personnalisés reposeraient sur des fautes inventées |
| La Phase 2 se fait sans Figma (décision D4 du 8 décembre 2026) | le fichier fourni est vide ; l'interface sera conçue à partir d'un système de design documenté dans le code, que tu valideras avant la généralisation aux écrans |
| Les robots (7) restent avant l'entraîneur (8) | l'entraîneur réutilise la partie contre le moteur |

Ordre retenu : 0 → 1 → 3 → 2 → 4 → 5 → 6 → 7 → 8 → 9 → 10.

Taille indicative : S = une session de travail, M = deux à trois, L = quatre ou plus. Ce sont des ordres de grandeur, à réviser à la fin de chaque phase.

---

## Phase 1 — Architecture et fondations (L)

Dépend de : D1, D3, D5.

1. Dépôt git et premier commit de l'état actuel.
2. **Sauvegarde des analyses existantes** : export JSON des clés `sfa:`, livré et utilisé avant tout le reste.
3. Mise en place de la pile (Vite, TypeScript, Vitest) ; les tests actuels de `metrics.js` tournent dans le nouvel outil.
4. Découpage de `app.js` : service chess.com, agrégations, stockage, rendu.
5. Base IndexedDB, schéma version 1, système de migrations.
6. Migration des analyses existantes, avec vérification d'intégrité ; les clés d'origine sont conservées.
7. Conservation des parties ; période en mois calendaires réels.
8. Import PGN (un ou plusieurs fichiers), doublons, validation, rapport d'erreurs.
9. Export et import d'une sauvegarde complète.
10. Routeur et coquille de navigation ; gestion commune des erreurs, des chargements et des états vides.
11. Documents : `PROJECT.md`, `DATABASE.md`, `TESTING.md`, `CHANGELOG.md`, `KNOWN_ISSUES.md`.

Terminée quand : l'application fait tout ce qu'elle fait aujourd'hui, les parties et analyses survivent à un rechargement et à un passage hors ligne, tes anciennes analyses sont lisibles, et les tests unitaires, d'intégration (stockage, import, migration) et de bout en bout passent.

**Bilan (8 décembre 2026) : les onze points sont réalisés.** Détail dans `CHANGELOG.md`, vérifications dans `TESTING.md`.

Écarts par rapport au plan :

- Point 2 : ton adresse d'origine n'étant pas connue, l'export des anciennes analyses est une page autonome (`public/export-analyses.html`) à ouvrir depuis cette adresse, complétée par une détection automatique si la nouvelle application tourne à la même adresse. **Je n'ai pas pu l'exécuter sur tes vraies données** : la reprise est vérifiée sur des données d'essai au format de l'ancienne application.
- Le moteur n'a reçu aucune modification, pas même le réglage `Contempt` : tout changement d'évaluation est regroupé en Phase 3, avec ses positions de référence.
- « Hors ligne » couvre la consultation. L'analyse demande encore une connexion (moteur téléchargé), jusqu'à la Phase 3.

Reste à faire de ton côté : lancer `npm run dev`, reprendre tes anciennes analyses (`PROJECT.md`), et me dire si tout ce que tu utilisais est bien là.

## Phase 3 — Analyseur d'échecs (L)

Dépend de : Phase 1, D2.

1. Stockfish 19 lite servi par l'application ; service d'analyse (groupe de Workers, file à priorités, annulation, reprise, délais, redémarrage).
2. Cache de positions.
3. Évaluations stockées du point de vue des blancs, mats avec leur distance, contexte complet.
4. Comparaison coup joué / meilleur coup dans la même recherche.
5. Sept classes, seuils calibrés sur des parties de référence et figés par des tests.
6. Profils rapide, standard, approfondi, expert, personnalisé ; profondeur atteinte affichée.
7. Détecteurs de motifs, chacun avec ses positions de test.
8. Explications par gabarits avec niveau de certitude ; remplacement des textes psychologiques actuels.
9. Bilan : graphique d'évaluation, moments décisifs, résumé en cinq questions.
10. Ré-analyse proposée pour les analyses issues de l'ancien moteur.

Terminée quand : sur la partie de référence de l'audit, aucun coup théorique d'ouverture n'est classé comme faute ; aucun « meilleur coup » ne porte de perte ; la classification est stable entre les profils standard et approfondi au-delà d'un seuil fixé en début de phase ; une analyse interrompue reprend sans recalcul ; le moteur fonctionne hors ligne.

**Seuil de stabilité** : sur le jeu de parties de référence, entre les profils standard et approfondi, au moins 85 % des coups gardent le même niveau de faute (sans faute, imprécision, erreur, gaffe), et au moins 90 % des erreurs et gaffes du profil standard restent au moins des imprécisions au profil approfondi.

Historique : proposé le 9 décembre 2026 sur les sept classes. Mesuré à 75 % avec les bornes provisoires, puis à 84,7 % avec des bornes élargies (ta décision), les classes sans faute étant trop proches du bruit du moteur. Le même jour, tu as décidé de faire porter le seuil sur les niveaux de faute et de présenter excellent, bon coup et correct comme indicatifs. Détail dans `CALIBRATION.md`.

La partie de référence de l'audit (Carlsen, 149 demi-coups) n'avait pas été conservée. Le jeu de référence est dans `tests/reference/`.

Découpage en étapes :

| Étape | Contenu (points du plan) | Statut |
| --- | --- | --- |
| 3a | moteur embarqué, groupe de moteurs, file à priorités, annulation, délais, redémarrage (1) ; évaluations du point de vue des blancs, mats avec distance (3) ; comparaison dans la même position (4) ; sept classes à seuils provisoires (5, partiel) ; profils rapide, standard, approfondi, personnalisé, profondeur atteinte affichée (6, sans Expert) ; ré-analyse proposée partie par partie (10, partiel) | faite le 9 décembre 2026 |
| 3b | cache de positions (2) ; reprise d'une analyse interrompue sans recalcul (1) | faite le 9 décembre 2026 |
| 3c | jeu de parties de référence, calibrage et gel des seuils, mesure de stabilité, précision par coup (5) | faite le 9 décembre 2026 |
| 3d | détecteurs de motifs et explications par gabarits avec niveau de certitude (7, 8) | faite le 10 décembre 2026 |
| 3e | bilan : graphique d'évaluation, moments décisifs, résumé (9) ; ré-analyse par lot (10) ; profil Expert (6) | faite le 10 décembre 2026 |

**Bilan de l'étape 3a (9 décembre 2026).** Le moteur Stockfish 19 lite est servi par l'application : l'analyse fonctionne sans connexion. Le meilleur coup et le coup joué sont évalués depuis la même position et à la même profondeur, ce qui supprime le « meilleur coup qui perd des points ». Sur une partie de Carlsen analysée au profil rapide, l'ouverture coûte 3 centipions par coup et aucun coup d'ouverture n'est une faute (l'ancien moteur : 93 centipions par coup, `1.d4` « imprécision »). Ce n'est pas encore le critère final : les seuils ne sont pas calibrés.

**Bilan de l'étape 3c (9 décembre 2026).** Sur 1 291 demi-coups de référence : aucun coup théorique classé faute, aucun coup certain mal classé, 94,2 % des coups au même niveau de faute entre les profils standard et approfondi, 97,8 % des fautes graves confirmées. Les cinq critères de fin de Phase 3 sont désormais tenus : aucun coup théorique classé faute (mesuré sur les lignes de référence, la partie de l'audit n'étant plus disponible), aucun meilleur coup avec une perte, stabilité, reprise sans recalcul (3b), moteur hors ligne (3a). Il reste les points 7 à 10 du plan (étapes 3d et 3e).

**Bilan de l'étape 3d (10 décembre 2026).** Chaque demi-coup reçoit une explication faite de faits vérifiables, chacun marqué certain, probable ou indicatif (`ARCHITECTURE.md` §4.5). Sur les 99 fautes des miniatures et parties réelles du jeu de référence (`npm run explain`) : 51 % ont au moins un fait certain (mat ou matériel au terme de la variante), 20 % un motif probable, 29 % seulement l'écart du moteur, présenté comme tel. Pour les erreurs et gaffes : 54 % / 21 % / 25 %. Aucune anomalie (faute sans fait, explication indicative d'un bon coup, texte mal formé). Les fautes restées indicatives sont positionnelles : l'application ne sait pas encore les nommer. La relecture du rapport a fait corriger, avant livraison, des bilans lus trop loin dans la variante, des reprises prises pour des pièces sans défense, et le texte des promotions.

**Bilan de l'étape 3e et de la Phase 3 (10 décembre 2026).** La vue d'une partie montre la courbe des chances de gain, le coup où la partie a basculé, les moments décisifs et un résumé en cinq questions, chaque réponse tirée de l'analyse et reliée au coup. L'écran Parties propose de mettre à jour par lot les analyses qui ne le sont pas. Le profil Expert analyse avec le moteur complet, servi par l'application ; une analyse réelle est vérifiée dans Chrome. Les dix points du plan de la Phase 3 sont réalisés et ses cinq critères de fin sont tenus (voir le bilan de l'étape 3c). Reste en limite connue : les fautes positionnelles n'ont qu'une explication indicative.

## Phase 2 — Interface (L)

Dépend de : Phase 1, Phase 3, D6 (identité visuelle). Sans Figma (D4).

1. Système de design écrit et documenté (`docs/DESIGN_SYSTEM.md`) : couleurs, typographies, espacements, états, thèmes. Identité propre, sans reprise de celle de chess.com.
2. Un écran de référence réalisé avec ce système et **soumis à ta validation** avant de généraliser.
3. Composants communs : bouton, carte, tableau, onglets, filtres, fenêtre de confirmation, messages d'état.
4. Échiquier interactif : déplacement des pièces, coups légaux, flèches, cases marquées, pièces SVG, variantes jouables, clavier.
5. Écrans existants refondus : Accueil, Analyser, Historique, Bilan, Statistiques.
6. Adaptation mobile, thème clair et thème sombre, accessibilité au clavier.
7. Contrôle visuel écran par écran (captures bureau et mobile) par rapport au système de design, écarts documentés.

Terminée quand : chaque écran livré respecte le système de design validé, chaque contrôle visible a une action, et les tests d'interface (navigation, filtres, échiquier, adaptation mobile, états d'erreur) passent.

## Phase 4 — Statistiques avancées (M)

Dépend de : Phases 1, 3, 2.

Tableau de bord ; évolution du classement ; graphiques par jour, semaine et mois ; comparaison de périodes ; statistiques par couleur, cadence, phase et ouverture (noms et codes issus du référentiel libre) ; temps de réflexion ; chaque chiffre accompagné de la taille de son échantillon.

Terminée quand : chaque statistique est couverte par un test sur des données connues, et aucun chiffre ne s'affiche sans les données qui le fondent.

## Phase 5 — Problèmes (L)

Dépend de : Phases 1, 3, 2.

Préparation du sous-ensemble de la base Lichess ; écran de résolution avec validation coup par coup, correction et variante ; classement interne du joueur ; modes (libre, série quotidienne, chronométré, par thème, par difficulté, révision des erreurs) ; historique des tentatives ; **exercices personnalisés** : positions de tes parties où une tactique a été manquée, retenues seulement si la solution est unique et vérifiée au profil approfondi.

Terminée quand : un problème ne peut pas être validé par un mauvais coup ni refusé pour un bon ; chaque exercice personnalisé a une solution unique démontrée par le moteur ; les résultats sont enregistrés et relus après rechargement.

## Phase 6 — Leçons et répétition espacée (L)

Dépend de : Phases 1, 2.

Format de fichier de leçon ; moteur de leçon (introduction, explication, démonstration, exercice, question, correction, résumé) ; bibliothèque par niveau et par thème ; progression ; répétition de variantes coup par coup avec indice, nouvel essai et replanification ; algorithme de répétition espacée ; import de ton propre répertoire d'ouvertures en PGN. Premières leçons originales, en petit nombre, relues une par une.

Terminée quand : une leçon se suit de bout en bout, la progression est conservée, une variante ratée revient à l'échéance calculée (testé avec une horloge simulée), et la bibliothèque n'affiche que du contenu réellement écrit.

## Phase 7 — Robots (M)

Dépend de : Phases 3, 2.

Partie complète contre le moteur (horloge, abandon, nulle, revanche) ; catalogue et fiches ; force réglée par les options du moteur ; dix personnalités définies par une configuration et une règle de choix parmi plusieurs coups candidats ; analyse de la partie ; statistiques contre chaque robot.

Terminée quand : chaque personnalité se distingue des autres par un comportement mesuré sur un lot de parties automatiques (taux de captures, d'échecs, d'échanges, perte moyenne). Les niveaux affichés sont présentés comme indicatifs tant qu'ils ne sont pas étalonnés.

## Phase 8 — Entraîneur (M)

Dépend de : Phases 7, 3.

Quatre modes d'assistance ; détection des menaces et des pièces en prise avant ton coup ; coups candidats ; indices en trois paliers (zone, pièce, coup) ; explication après le coup ; interventions activables ; bilan final. L'entraîneur ne joue jamais à ta place.

Terminée quand : en mode autonome aucune aide n'apparaît ; chaque indice est exact au regard du moteur ; toute menace signalée est réelle.

## Phase 9 — Intelligence pédagogique (M)

Dépend de : Phases 4, 5, 6, 8.

Profil du joueur alimenté par les analyses, les problèmes, les leçons et l'entraîneur ; faiblesses avec preuves chiffrées et niveau de confiance ; seuils d'échantillon en dessous desquels aucune conclusion n'est affichée ; recommandations croisées (une faiblesse mène à des problèmes ciblés et à une leçon, que l'entraîneur surveille ensuite) ; mesure des progrès dans le temps.

Terminée quand : chaque recommandation affiche les données qui la justifient et sa confiance ; avec trop peu de parties, le profil dit qu'il ne sait pas ; le parcours complet « faiblesse détectée → exercices → leçon → progrès mesuré » est couvert par un test.

## Phase 10 — Finalisation (M)

Tests complets ; performance sur de gros volumes (milliers de parties, lots d'analyse, mémoire) ; autres navigateurs ; accessibilité ; sécurité ; sauvegarde et restauration ; vérification visuelle et fonctionnelle de chaque écran ; documentation à jour.

Le projet n'est déclaré terminé que si les seize critères de réussite du cahier des charges sont remplis.

---

## En attente de ta part

| # | Décision | Bloque |
| --- | --- | --- |
| Reprise de tes anciennes analyses | toujours vérifiée sur données d'essai seulement : à faire de ton côté quand tu le souhaites (`PROJECT.md`) | rien, mais c'est la seule preuve sur tes vraies données |
| Validation de la Phase 3 | ouvrir une partie analysée : graphique, résumé en cinq questions, moments décisifs ; essayer le profil Expert sur une partie courte | Phase 2 |
| D6 | identité visuelle distincte de chess.com | Phase 2 |

Décisions déjà prises (D1 à D5) : voir `PROJECT.md`.

## Journal

| Date | Événement |
| --- | --- |
| 2026-12-08 | Phase 0 réalisée : audit du code, tests de bout en bout, mesures moteur, tentative d'analyse Figma (fichier fourni vide). Cinq documents créés dans `docs/`. Aucun fichier applicatif modifié. |
| 2026-12-08 | Phase 0 validée. Décisions : pile Vite + TypeScript + Preact + Vitest, Stockfish 19 lite en Phase 3, dépôt git local (commit `527f38c`), interface sans Figma, adresse d'origine non communiquée. |
| 2026-12-08 | Phase 1 réalisée sur la branche `phase-1` : base locale, import PGN, sauvegarde, reprise des anciennes analyses, navigation par écrans. 57 tests unitaires et d'intégration, 50 vérifications de bout en bout, typage et construction sans erreur. En attente de validation. |
| 2026-12-09 | Phase 1 validée et enregistrée (commit `85ba29e`). Phase 3 commencée. |
| 2026-12-10 | Étape 3e : graphique d'évaluation, bascule, moments décisifs, résumé en cinq questions (tes questions par défaut), mise à jour des analyses par lot, profil Expert sur le moteur complet. Les dix points de la Phase 3 sont faits. 163 tests, 65 vérifications de bout en bout. |
| 2026-12-10 | Étape 3d validée ; pour la 3e, profil Expert retenu : moteur complet servi en local, partie entière (ta décision). |
| 2026-12-10 | Étape 3c validée. Étape 3d : explications par faits vérifiables avec niveau de certitude (mat, matériel au terme de la variante, sept motifs), textes « Pourquoi » remplacés par des constats. Sur 99 fautes du jeu de référence : 51 % expliquées avec certitude, 20 % par un motif probable, 29 % seulement indicatives. 150 tests, 55 vérifications de bout en bout. |
| 2026-12-09 | Étape 3b validée, enregistrée (commit `0f5bd92`). Étape 3c : jeu de référence, sources Lichess vérifiées, seuils figés (2 / 3 / 4 — 5 / 10 / 15), règles des mats, précision de Lichess ; deux décisions de ta part sur la stabilité. 116 tests, 52 vérifications de bout en bout, calibrage réussi. |
| 2026-12-09 | Étape 3a validée, enregistrée (commit `c45981d`). Étape 3b : cache de positions dans la base (schéma version 2), reprise d'une analyse interrompue. 81 tests unitaires, d'intégration et moteur ; 52 vérifications de bout en bout. |
| 2026-12-09 | Étape 3a : Stockfish 19 lite embarqué, groupe de moteurs, comparaison dans la même position, sept classes provisoires, profils. 74 tests unitaires, d'intégration et moteur ; 51 vérifications de bout en bout. |
