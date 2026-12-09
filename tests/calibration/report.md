# Rapport de calibrage

Produit par `npm run calibrate` le 2026-12-09, 14,2 min, moteur Stockfish 19 Lite WASM (nn-61e7af4bb97d.nnue), 4 moteurs en parallèle, comme dans l'application.

Jeu : 11 lignes théoriques, 5 miniatures à coups certains, 12 parties réelles complètes ; 1291 demi-coups.

| Profil | Profondeur visée | Atteinte : min | moyenne |
| --- | --- | --- | --- |
| standard | 16 | 9 | 14,4 |
| approfondi | 20 | 10 | 17,6 |

## Seuils provisoires (0,5 / 1,5 / 3 — 5 / 10 / 20)

- Coups théoriques classés comme fautes : **0**
- Coups certains mal classés : **0**
- Même niveau de faute entre standard et approfondi : **94,5 %** (1220 / 1291 ; exigé 85 %)
- Même classe (sept classes, pour information) : 76,5 % (987 / 1291)
- Erreurs et gaffes du profil standard restées au moins des imprécisions au profil approfondi : **97,8 %** (44 / 45 ; exigé 90 %)

Répartition des classes sur les parties réelles :

| Classe | standard | approfondi |
| --- | --- | --- |
| Meilleur coup | 703 | 720 |
| Excellent | 105 | 92 |
| Bon coup | 90 | 75 |
| Correct | 42 | 64 |
| Imprécision | 56 | 41 |
| Erreur | 28 | 31 |
| Gaffe | 9 | 10 |

## Seuils retenus (2 / 3 / 4 — 5 / 10 / 15)

- Coups théoriques classés comme fautes : **0**
- Coups certains mal classés : **0**
- Même niveau de faute entre standard et approfondi : **94,2 %** (1216 / 1291 ; exigé 85 %)
- Même classe (sept classes, pour information) : 85,1 % (1099 / 1291)
- Erreurs et gaffes du profil standard restées au moins des imprécisions au profil approfondi : **97,8 %** (44 / 45 ; exigé 90 %)

Répartition des classes sur les parties réelles :

| Classe | standard | approfondi |
| --- | --- | --- |
| Meilleur coup | 842 | 840 |
| Excellent | 56 | 47 |
| Bon coup | 27 | 37 |
| Correct | 15 | 27 |
| Imprécision | 56 | 41 |
| Erreur | 22 | 21 |
| Gaffe | 15 | 20 |

