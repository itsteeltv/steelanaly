# CALIBRATION — classification des coups

État au 9 décembre 2026 (Phase 3, étape 3c). Règles appliquées : `ARCHITECTURE.md` §4.4. Valeurs figées par `tests/unit/metrics.test.ts`. Dernier rapport brut : `tests/calibration/report.md` (`npm run calibrate`).

## Sources vérifiées

Les fichiers ci-dessous ont été lus le 9 décembre 2026 (code source public de Lichess, licence AGPL ; seuls des seuils et des formules en sont repris, pas de code).

| Élément | Fichier | Ce qui en est repris |
| --- | --- | --- |
| Probabilité de gain | `lichess-org/scalachess`, `core/src/main/scala/eval.scala` (`WinPercent`) | `50 + 50 × (2 / (1 + e^(-0,00368208 × cp)) - 1)`, centipions bornés à ±1000. C'est déjà la formule de l'application : rien à changer |
| Seuils de faute | `lichess-org/lila`, `modules/tree/src/main/Advice.scala` | 0,1 / 0,2 / 0,3 de « winning chances » (échelle -1 à 1), soit **5 / 10 / 15 points** de probabilité de gain |
| Mats | même fichier, `MateAdvice` | mat forcé laissé : gaffe, ou erreur si la position valait déjà moins de -7, ou imprécision sous -9,99 ; mat forcé perdu : gaffe, ou erreur si l'on reste au-dessus de +7, ou imprécision au-dessus de +9,99 |
| Précision | `lichess-org/lila`, `modules/analyse/src/main/AccuracyPercent.scala` ; `lichess-org/scalalib`, `lila/src/main/scala/Maths.scala` | précision par coup `103,1668 × e^(-0,043544 × perte) - 3,1669 + 1`, bornée à [0, 100] ; précision de partie = moyenne de la moyenne pondérée par la volatilité (écart-type de population sur une fenêtre glissante, borné à [0,5 ; 12]) et de la moyenne harmonique (valeurs sous 1 comptées comme 1) |

L'audit (R-5) se trompait sur les seuils de Lichess (il annonçait 10 / 20 / 30 points) : voir `KNOWN_ISSUES.md`.

Écart assumé avec Lichess : la perte de chaque coup est mesurée entre le meilleur coup et le coup joué dans la même recherche, et non entre deux positions évaluées séparément (c'est ce qui a corrigé P0-2). Les fenêtres de volatilité utilisent la suite des évaluations des positions.

## Jeu de référence

`tests/reference/` : 1 291 demi-coups.

- 11 lignes théoriques d'ouverture (Espagnole fermée et berlinoise, Italienne, Najdorf, Caro-Kann, Winawer, Tartakover, Slave, Est-indienne, Grünfeld, Anglaise). Aucun coup ne doit y être classé faute.
- 5 miniatures avec 10 coups dont la classe est certaine par la logique des échecs : un coup qui mate ou force le mat est un meilleur coup ; un coup qui laisse un mat forcé dans une position non perdue est une gaffe. Une attente a été retirée parce qu'elle n'était pas certaine (`7.Fe2` du piège Blackburne-Shilling : la position était peut-être déjà perdue, et la règle des mats donnerait alors « erreur »).
- 12 parties réelles publiques de chess.com (novembre 2026, cadence blitz ou bullet, adversaires classés de 744 à 3321), sans vérité connue, pour mesurer la stabilité.

## Critères

1. Aucun coup théorique classé imprécision ou pire, aux profils standard et approfondi.
2. Aucun coup certain mal classé, aux deux profils.
3. Stabilité entre standard et approfondi : au moins 85 % des coups au même niveau de faute (sans faute, imprécision, erreur, gaffe), et au moins 90 % des erreurs et gaffes du profil standard restées au moins des imprécisions au profil approfondi.

Le critère 3 portait d'abord sur les sept classes (voir Historique).

## Résultats (seuils retenus)

Mesure du 9 décembre 2026, 4 moteurs comme dans l'application. Profondeur atteinte en moyenne : 14,4 au profil standard (16 visés), 17,6 au profil approfondi (20 visés).

| Critère | Résultat |
| --- | --- |
| Coups théoriques classés fautes | 0 |
| Coups certains mal classés | 0 |
| Même niveau de faute | **94,2 %** (1 216 / 1 291) |
| Erreurs et gaffes confirmées | **97,8 %** (44 / 45) |
| Même classe parmi les sept (information) | 85,1 % (1 099 / 1 291) |

Variabilité : le temps de recherche est plafonné, donc deux mesures diffèrent. Sur trois passages avec les mêmes seuils, la stabilité des sept classes a valu 87,9 % (4 parties), puis 84,7 % et 85,1 % (12 parties), et la confirmation des fautes graves 88 % (sur 25 fautes seulement, avec 4 parties) puis 95,7 % et 97,8 % (sur 45 à 47 fautes, avec 12 parties). Les fautes non confirmées étaient toutes des coups limites : meilleur coup surestimé à faible profondeur, perte de 5,0 contre 4,98, mat vu par un profil et pas par l'autre dans une position déjà perdue.

## Historique des décisions

| Date | Décision |
| --- | --- |
| 9 déc. 2026 | Fautes à 5 / 10 / 15 points, comme Lichess, au lieu de 5 / 10 / 20 : référence publique vérifiée. Les deux jeux de seuils tenaient les critères 1 et 2 |
| 9 déc. 2026 | Règles des mats de Lichess appliquées telles quelles |
| 9 déc. 2026 | Bornes provisoires 0,5 / 1,5 / 3 : 75 % de coups de même classe seulement. Le moteur lui-même change de premier choix dans 24 à 27 % des positions entre les deux profils. Ta décision : élargir les bornes à 2 / 3 / 4 |
| 9 déc. 2026 | Avec 2 / 3 / 4 sur le jeu agrandi : 84,7 %, sous les 85 %. Ta décision : le seuil porte sur les niveaux de faute ; excellent, bon coup et correct sont affichés comme indicatifs et ne servent à aucune statistique ni recommandation |

## Refaire la mesure

`npm run calibrate` (environ 15 minutes ; ne rien lancer de lourd en parallèle, la profondeur atteinte baisserait). Le rapport est réécrit dans `tests/calibration/report.md` ; les analyses brutes vont dans `tests/calibration/analyses.json` (non versionné). Le test échoue si un critère n'est plus tenu par les seuils de l'application.
