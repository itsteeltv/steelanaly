# FEATURES — existant contre les 8 modules visés

État au 10 décembre 2026, fin de Phase 3. Les états « existe » renvoient à des vérifications réelles : `AUDIT.md` pour l'existant d'origine, `TESTING.md` pour ce qui a été ajouté en Phase 1.

Légende : ✅ existe et vérifié · 🟡 existe mais à améliorer · ❌ à créer. La colonne « Phase » renvoie à `ROADMAP.md`.

## Vue d'ensemble

| Module | Existant | À améliorer | À créer | Couverture estimée |
| --- | --- | --- | --- | --- |
| 1. Statistiques avancées | score, V/N/D, couleur, ouvertures, causes | précision, ouvertures, conseils | graphiques, classement, phases, périodes, confiance | ≈ 25 % |
| 2. Explications des coups | éval avant/après, meilleur coup, réponse adverse, classification calibrée, explications avec certitude (mat, matériel, 7 motifs) | fautes positionnelles (indicatif seulement) | variantes jouables, flèches | ≈ 55 % |
| 3. Bilan interactif | cartes, phases, graphique d'évaluation, bascule, moments décisifs, résumé en cinq questions | conseils | exercices tirés des erreurs | ≈ 65 % |
| 4. Jouer avec l'entraîneur | rien | — | tout | 0 % |
| 5. Robots | rien | — | tout | 0 % |
| 6. Leçons | rien | — | tout | 0 % |
| 7. Problèmes | rien | — | tout | 0 % |
| 8. Cours et répétition espacée | rien | — | tout | 0 % |
| Profil pédagogique | conseils isolés, sans mémoire | — | profil, confiance, liens entre modules | ≈ 5 % |
| Socle : données, moteur, import | chess.com, base locale, import PGN, sauvegarde, reprise des anciennes analyses, navigation | moteur | file d'analyse, cache de positions, profils | ≈ 60 % |

Les pourcentages sont des ordres de grandeur pour situer l'effort, pas des mesures.

## Socle commun

| Fonction | État | Phase |
| --- | --- | --- |
| Récupération chess.com (profil, statistiques, archives, PGN) | ✅ | fait en 1 |
| Filtrage par période calendaire réelle | ✅ | fait en 1 |
| Conservation locale des parties, consultation et analyse hors ligne | ✅ | fait en 1 et 3a |
| Import d'un ou plusieurs PGN, détection des doublons, validation, rapport d'erreurs | ✅ | fait en 1 |
| Base locale persistante (IndexedDB) | ✅ | fait en 1 |
| Migration et sauvegarde des analyses existantes | ✅ vérifié sur données d'essai ; à exécuter sur tes données | fait en 1 |
| Export et import d'une sauvegarde complète | ✅ | fait en 1 |
| Moteur récent hébergé localement | ✅ Stockfish 19 lite | fait en 3a |
| File d'analyse avec priorités, annulation, reprise | ✅ | fait en 3a et 3b |
| Cache des positions partagé entre parties | ✅ | fait en 3b |
| Profils d'analyse : rapide, standard, approfondi, expert, personnalisé | ✅ tous ; Expert sur le moteur complet ; profondeur atteinte affichée | 3a, 3e |
| Navigation entre écrans | 🟡 cinq écrans (Accueil, Statistiques, Parties, Partie, Paramètres) | routeur fait en 1 ; refonte en 2 |
| Thème clair | ❌ | 2 |
| Accessibilité au clavier | 🟡 flèches seulement | 2 |

## Module 1 — Statistiques avancées

| Fonction | État | Phase |
| --- | --- | --- |
| Parties, victoires, défaites, nulles, pourcentage | ✅ | 4 |
| Précision moyenne | 🟡 celle de chess.com, partielle | 4 (précision du moteur local) |
| Classement actuel | ✅ à l'accueil | 4 |
| Évolution du classement | ❌ (la donnée est dans chaque partie) | 4 |
| Gaffes, erreurs, imprécisions | 🟡 sur les parties analysées, non fiable avant la Phase 3 | 4 |
| Temps moyen de réflexion | 🟡 calculé par coup, jamais agrégé | 4 |
| Performances par couleur | ✅ score ; ❌ précision, ouvertures et erreurs par couleur | 4 |
| Statistiques par cadence | 🟡 calculées, non affichées | 4 |
| Statistiques par phase | 🟡 centipions et fautes ; ❌ matériel perdu, occasions manquées | 4 |
| Ouvertures les plus jouées | 🟡 12 lignes, en anglais (découpage des noms corrigé en 1) | 4 |
| Meilleures et pires ouvertures, variantes, comparaison | 🟡 une meilleure et une pire, en conseil | 4 |
| Graphiques quotidiens, hebdomadaires, mensuels | ❌ | 4 |
| Comparaison de périodes, progrès, régressions | ❌ | 4 |
| Erreurs récurrentes, habitudes, faiblesses | 🟡 4 motifs établis par les variantes du moteur (3d), sans seuil d'échantillon | 9 |
| Recommandations fondées sur les données, avec niveau de confiance | 🟡 conseils sans seuil d'échantillon | 9 |

## Module 2 — Explications des coups

| Fonction | État | Phase |
| --- | --- | --- |
| Coup joué, évaluation avant et après | ✅ | 3 |
| Classification | ✅ coup joué et meilleur coup comparés dans la même position ; seuils calibrés, règles des mats de Lichess | fait en 3a et 3c |
| Sept classes aux règles écrites | ✅ (`ARCHITECTURE.md` §4.4, `CALIBRATION.md`) | fait en 3c |
| Meilleur coup disponible | ✅ | 3 |
| Meilleure réponse adverse | ✅ | 3 |
| Conséquences, menaces ignorées, pièces attaquées | ✅ réfutation : mat, matériel perdu, motif de la réponse adverse (fourchette, clouage, enfilade, découverte, pièce sans défense) | fait en 3d |
| Matériel gagné ou perdu | ✅ bilan au terme de la variante du moteur, à la dernière position réglée | fait en 3d |
| Conséquences stratégiques | ❌ | 3 (limité à ce qui est vérifiable) |
| Explication compréhensible, leçon à retenir | 🟡 gabarits remplis avec les coups et les cases réels, piste de travail par motif ; fautes positionnelles sans raison donnée | fait en 3d (partiel) |
| Échiquier : rejouer une variante, flèches, cases marquées, comparer deux coups | ❌ | 2 (composant) et 3 (données) |
| Navigation entre les coups | ✅ | 2 |
| Indication de certitude de l'explication | ✅ certain, probable, indicatif, avec légende | fait en 3d |

## Module 3 — Bilan interactif

| Fonction | État | Phase |
| --- | --- | --- |
| Résultat, précision, compteurs par classe | ✅ | 3 |
| Performances par phase | ✅ | 3 |
| Pires moments | 🟡 liste des 5 coups les plus coûteux | 3 |
| Moments décisifs, meilleurs moments | ✅ erreurs et gaffes des deux camps les plus coûteuses ; coup le plus fort démontré (question 5) | fait en 3e |
| Graphique d'évaluation de la partie | ✅ chances de gain des blancs, fautes marquées, clic vers la position | fait en 3e |
| Explication des erreurs et des bons coups | ✅ fautes et bons coups (mat, gain de matériel, motif joué) | fait en 3d |
| Menaces ratées, occasions manquées | ✅ mat manqué, gain manqué, motif manqué, coup par coup | fait en 3d |
| Navigation directe vers les moments importants | ✅ graphique, moments décisifs, réponses du résumé, coups coûteux | 3e |
| Comparaison coup joué / meilleur coup sur l'échiquier | 🟡 cases surlignées, sans variante | 3 |
| Exercices créés à partir des erreurs | ❌ | 5 |
| Résumé final en cinq questions | ✅ bascule, plus grosse faute, occasion manquée, phase la plus coûteuse, ce qui a marché ; réponses tirées de l'analyse | fait en 3e |

## Module 4 — Jouer avec l'entraîneur

Tout est à créer (Phase 8) : partie contre le moteur, choix de la couleur, de la difficulté et de la cadence, quatre modes d'assistance (autonome, indices, accompagné, pédagogique), détection des menaces et des pièces attaquées, coups candidats, indices progressifs, explication après chaque coup, bilan final. Dépend de l'échiquier interactif (Phase 2), du moteur (Phase 3) et des robots (Phase 7).

## Module 5 — Robots

Tout est à créer (Phase 7) : catalogue, fiche de présentation, dix personnalités, choix de difficulté, partie, revanche, analyse de la partie, statistiques contre chaque robot.

Point acquis pendant l'audit : Stockfish 19 lite expose `UCI_LimitStrength`, `UCI_Elo` (1320 à 3190) et `Skill Level` (0 à 20), et ces réglages changent réellement les coups joués. En dessous de 1320, et pour différencier les styles, il faudra une sélection de coup propre à l'application parmi plusieurs candidats du moteur.

## Module 6 — Leçons

Tout est à créer (Phase 6) : bibliothèque par niveau, thème, difficulté et durée ; moteur de leçon en huit étapes ; suivi de progression. Le contenu pédagogique doit être original : la bibliothèque démarrera petite et affichera honnêtement ce qui existe.

## Module 7 — Problèmes

Tout est à créer (Phase 5) : treize types d'exercices, classement interne, huit modes, correction avec variante, historique, et la priorité : les exercices tirés de tes propres parties.

Source envisagée : la base de problèmes de Lichess, publiée sous licence CC0, qui fournit position, solution, classement et thèmes. Un sous-ensemble sera embarqué. Aucun contenu de chess.com ne sera copié.

## Module 8 — Cours et répétition espacée

Tout est à créer (Phase 6) : cours, répétition de variantes coup par coup, validation, indice puis nouvel essai en cas d'erreur, planification des révisions, suivi de mémorisation.

## Fonction transversale — profil pédagogique

| Fonction | État | Phase |
| --- | --- | --- |
| Forces, faiblesses, erreurs récurrentes | 🟡 recalculées à chaque affichage, non mémorisées | 9 |
| Difficultés tactiques, stratégiques, en finale | 🟡 phase la plus faible seulement | 9 |
| Ouvertures problématiques | 🟡 une seule, en conseil | 9 |
| Exercices réussis et ratés, leçons terminées | ❌ | 5, 6, puis 9 |
| Objectifs d'apprentissage | ❌ | 9 |
| Niveau de confiance de chaque conclusion | ❌ | 9 |
| Circulation entre modules (analyse → statistiques → problèmes → leçons → entraîneur) | ❌ | 9 |

## Ce qui ne sera pas fait sans ta décision

- Explications rédigées par un modèle de langage : cela suppose un service payant. Par défaut, les explications seront produites par des règles vérifiables à partir du moteur et de la position.
- Comptes utilisateurs en ligne, synchronisation entre appareils : l'application reste locale, avec export et import de sauvegarde.
- Déploiement public : la licence GPL-3 de Stockfish impose alors des obligations à étudier.
