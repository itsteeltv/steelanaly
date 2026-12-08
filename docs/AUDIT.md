# AUDIT — état réel du projet au 8 décembre 2026

Phase 0. Aucun fichier de l'application n'a été modifié pendant cet audit.

## 1. Méthode

| Vérification | Comment | Résultat |
| --- | --- | --- |
| Lecture du code | 100 % des fichiers applicatifs (1 547 lignes) | fait |
| Tests existants | `node test.mjs` | passent (exit 0) |
| Test de bout en bout | Chrome headless piloté par le protocole DevTools, application servie par `python -m http.server`, compte public `magnuscarlsen`, 1 mois (34 parties) | l'application fonctionne (détail §3) |
| Mesures moteur | mêmes 17 positions d'une ligne théorique (Semi-Slave d'échange), Stockfish 10 actuel contre Stockfish 19 lite, profondeurs 8 à 22 | §4 |
| Stabilité des classifications | la même partie de 149 demi-coups analysée par l'application aux profondeurs 8, 11 et 14 | §4 |

Machine de test : 16 cœurs logiques, 32 Go, Node 26.1, Python 3.14, Chrome et Edge installés.

**Ce qui n'a pas été vérifié** (à ne pas tenir pour acquis) :

- Firefox et Safari ; seul Chrome a été testé.
- Tes propres données : tes analyses vivent dans le `localStorage` de ton navigateur, auquel je n'ai pas accès.
- Les très gros historiques (option « tout ») : les problèmes de performance du §5 sont déduits du code, pas chronométrés.
- Les parties par correspondance (calcul du temps par coup).
- Stockfish 19 complet (94 Mo) et le mode multi-thread : seule la variante lite mono-thread a été mesurée, et sur 17 positions d'ouverture seulement.

Note pour les prochains tests automatisés : Cloudflare renvoie un challenge 403 à l'API chess.com pour le User-Agent `HeadlessChrome` et pour celui de `curl`. Un User-Agent de client déclaré (`chess-app-e2e-test/0.1`) est accepté. Dans un navigateur normal, l'API répond `200` avec `Access-Control-Allow-Origin: *`.

## 2. Inventaire réel

Le dépôt contient 8 fichiers. Pas de git, pas de `node_modules`, pas de build, pas de dossier `docs` avant cet audit.

| Fichier | Lignes | Rôle |
| --- | --- | --- |
| `index.html` | 148 | page unique, 4 sections masquées tant qu'aucune partie n'est chargée |
| `app.js` | 471 | tout le reste : appels API, état, agrégation, rendu HTML, cache, événements |
| `engine.js` | 162 | Worker Stockfish, protocole UCI, analyse d'une partie |
| `metrics.js` | 286 | fonctions pures : conversion des scores, classification, précision, phases, textes de conseils |
| `style.css` | 365 | thème sombre unique |
| `test.mjs` | 115 | assertions sur `metrics.js` uniquement |
| `package.json` | 6 | un seul script, `npm test` ; aucune dépendance déclarée |
| `vendor/chess.js` | 3 368 | chess.js 1.x copié à la main (BSD-2), version non inscrite dans le fichier |

Dépendances effectives :

| Dépendance | Chargement | État |
| --- | --- | --- |
| chess.js | fichier copié dans `vendor/` | récent (API `getHeaders`, `before`/`after`), dernière version publiée : 1.4.0 |
| Moteur | téléchargé à chaque session depuis `cdn.jsdelivr.net/npm/stockfish.js@10.0.2` | **obsolète**. Il s'identifie comme `Stockfish 2019-08-15 Multi-Variant` : ce n'est même pas Stockfish 10 officiel mais un dérivé multi-variantes, compilé en asm.js, 1 thread, table de hachage bloquée à 16 Mo. Le paquet `stockfish.js` n'est plus mis à jour ; son successeur `stockfish` est en version 19.0.1 (octobre 2026) |
| API chess.com | `api.chess.com/pub/player/…` | fonctionne, données publiques, pas de clé |

## 3. Fonctionnalités : ce qui marche vraiment

Légende : ✅ vérifié par test réel · 🟡 fonctionne mais avec une limite sérieuse · ❌ absent.

### Récupération des parties

| Fonction | État | Constat |
| --- | --- | --- |
| Recherche d'un profil | ✅ | profil + classements bullet/blitz/rapide/correspondance affichés |
| Pseudo inexistant | ✅ | message « pseudo introuvable sur chess.com » |
| Archives et PGN | ✅ | 34 parties chargées en 1,4 s |
| Filtrage par période | 🟡 | `app.js:49` prend les N derniers mois **où il y a eu des parties**, pas N mois calendaires. « 3 mois » peut couvrir un an pour un joueur irrégulier |
| Conservation des parties | ❌ | rien n'est stocké : après rechargement de la page, la liste est vide et tout doit être retéléchargé |
| Import PGN | ❌ | aucune partie ne peut entrer autrement que par chess.com |
| Usage hors ligne | ❌ | ni les parties ni le moteur ne sont disponibles sans réseau |

### Statistiques sans moteur

| Fonction | État | Constat |
| --- | --- | --- |
| Parties, V/N/D, score, score par couleur | ✅ | cohérents avec les données (34 parties, 23/5/6, 75 %) |
| Précision moyenne | 🟡 | c'est celle de chess.com, présente seulement pour les parties déjà passées par leur bilan |
| Statistiques par ouverture | 🟡 | 12 premières seulement. Le découpage du nom échoue sur les URL du type `…Variation...8.Nxd4-Re8` (`metrics.js:91`) : des coups restent collés au nom, donc une même ouverture est comptée en plusieurs lignes. Noms en anglais |
| Statistiques par cadence | 🟡 | calculées (`app.js:82`) mais jamais affichées ; elles ne servent qu'à un conseil |
| Causes de défaite et de victoire | ✅ | tableau correct |
| Conseils automatiques | 🟡 | voir §5.3 : certains se déclenchent sur des échantillons minuscules |
| Classement et son évolution, graphiques, comparaison de périodes | ❌ | aucun graphique dans l'application |

### Historique

| Fonction | État | Constat |
| --- | --- | --- |
| Liste, filtres cadence / couleur / résultat, recherche par ouverture | ✅ | 6 défaites, 17 parties avec les blancs, 3 « sicil » sur 34 |
| Limite d'affichage | 🟡 | `app.js:140` n'affiche que 300 lignes alors que le compteur annonce le total |
| Tri, pagination, recherche par adversaire | ❌ | |

### Analyse moteur

| Fonction | État | Constat |
| --- | --- | --- |
| Analyse d'une partie | ✅ | 149 demi-coups en 8,4 s (prof. 8), 13,2 s (prof. 11), 34,3 s (prof. 14) |
| Analyse de plusieurs parties | ✅ | l'une après l'autre, une seule à la fois |
| Interruption | ✅ | arrêt en 0,1 s ; les parties déjà terminées restent en cache, la partie en cours est perdue |
| Reprise d'une analyse interrompue | ❌ | elle repart de zéro |
| Cache | 🟡 | dans `localStorage`, voir §5.2 |
| Profondeurs | 🟡 | trois valeurs fixes (8, 11, 14) ; pas de limite de temps, pas de profil |
| Signe des évaluations | ✅ | 0 incohérence sur 149 demi-coups : l'évaluation après un coup est bien l'opposé de l'évaluation avant le suivant |
| **Fiabilité des évaluations** | ❌ **défectueux** | voir §4 : biais systématique et classifications instables |
| Variantes principales, coups alternatifs | 🟡 | la variante est lue mais seul son premier coup est gardé ; une seule ligne (MultiPV 1) |

### Vue détaillée d'une partie

| Fonction | État | Constat |
| --- | --- | --- |
| Échiquier, navigation (boutons, flèches du clavier, clic sur un coup), retournement | ✅ | |
| Barre d'évaluation | ✅ | horizontale, suit la position |
| Coup joué et coup recommandé surlignés, pastille de classification | ✅ | |
| Précision, centipions perdus, compteurs, tableau par phase, coups les plus coûteux | ✅ | affichés et cohérents entre eux |
| Échiquier interactif | ❌ | affichage seul : on ne peut ni jouer un coup, ni dérouler une variante, ni voir de flèche |
| Explication du coup | 🟡 | 4 textes génériques choisis par une heuristique, voir §5.3 |

## 4. Mesures : le moteur est le problème n°1

### 4.1 Un biais systématique en faveur du camp au trait

Sur une ligne théorique où l'évaluation réelle bouge à peine, Stockfish 10 note la position environ 0,6 à 0,85 pion trop haut pour le camp qui doit jouer. Conséquence : chaque coup, même parfait, semble « perdre » du terrain.

Cause identifiée et vérifiée par expérience : l'option `Contempt`, à 24 par défaut dans ce moteur, que `engine.js` ne désactive jamais.

| Réglage | Écart entre positions « trait aux blancs » et « trait aux noirs » | Centipions « perdus » par coup sur la ligne théorique |
| --- | --- | --- |
| SF10, Contempt 24 (actuel), prof. 8 | 85 | **88** |
| SF10, Contempt 24 (actuel), prof. 11 | 55 | **54** |
| SF10, Contempt 24 (actuel), prof. 14 | 56 | **57** |
| SF10, Contempt 0, prof. 8 | 26 | 30 |
| SF10, Contempt 0, prof. 11 | 17 | 21 |
| SF10, Contempt 0, prof. 14 | 14 | 14 |
| SF19 lite, prof. 14 | ≈ 0 | ≈ 6 |
| SF19 lite, prof. 18 | ≈ 0 | ≈ 2 |

Effet concret dans l'application, sur une partie de Magnus Carlsen analysée à la profondeur 8 : `1.d4` est une « imprécision », `3...c6` (Semi-Slave) une « erreur », l'ouverture coûte 93 centipions par coup, et le conseil affiché est « Phase la plus faible : ouverture ».

### 4.2 Des classifications qui changent avec la profondeur

Même partie (149 demi-coups), profondeur 14 prise comme référence :

| Profondeur | Même classification | Même meilleur coup | « Erreurs » et « gaffes » confirmées à la prof. 14 |
| --- | --- | --- | --- |
| 8 | 80 / 149 (54 %) | 75 / 149 | **1 sur 17** |
| 11 (réglage par défaut) | 94 / 149 (63 %) | 93 / 149 | **2 sur 6** |

Au réglage par défaut, deux fautes signalées sur trois ne résistent pas à une analyse un peu plus profonde. Les conseils qui en découlent ne sont donc pas fiables.

### 4.3 Un « meilleur coup » qui perd des points

L'évaluation avant le coup et l'évaluation après viennent de deux recherches indépendantes. Quand elles se contredisent, un coup étiqueté ★ meilleur se voit quand même attribuer une perte (`engine.js:124` et `engine.js:153`), qui entre dans la précision et dans les centipions perdus.

| Profondeur | Coups ★ avec une perte ≥ 5 points de probabilité de gain | Coups ★ avec ≥ 50 centipions « perdus » |
| --- | --- | --- |
| 8 | 10 sur 68 | 15 |
| 11 | 7 sur 72 | 10 |
| 14 | 10 sur 65 | 16 |

Symptôme visible : la liste « Les coups les plus coûteux » a affiché `73. d6 ★ +1.46 → +0.09`, parce qu'elle filtre sur la perte et non sur la classification (`metrics.js:134`).

### 4.4 Vitesse

Temps moyen par position, sur les 17 positions de test :

| Profondeur | Stockfish 10 actuel (asm.js) | Stockfish 19 lite (WASM, 1 thread) | Rapport |
| --- | --- | --- | --- |
| 8 | 112 ms | 5 ms | ×22 |
| 11 | 407 ms | 11 ms | ×37 |
| 14 | 866 ms | 42 ms | ×21 |
| 18 | 3 440 ms | 195 ms | ×18 |
| 22 | non mesuré | 1 049 ms | |

Stockfish 19 lite à la profondeur 18 est plus rapide que le moteur actuel à la profondeur 11, avec des évaluations stables à ±0,2 pion sur la ligne testée. Il pèse 1,8 Mo et ne demande aucune configuration de serveur. Ces chiffres viennent de positions d'ouverture ; le gain sur des parties entières reste à mesurer en Phase 3.

Options utiles exposées par Stockfish 19 lite et absentes du moteur actuel : `UCI_LimitStrength` et `UCI_Elo` (1320 à 3190), `UCI_ShowWDL`, table de hachage réglable. Vérifié : à `UCI_Elo 1320` et à `Skill Level 0`, le moteur joue réellement des coups différents d'un essai à l'autre, là où la pleine force rejoue toujours le même.

## 5. Problèmes, par priorité

### 5.1 Priorité 0 — bloquent la fiabilité ou risquent une perte de données

| # | Problème | Où | Conséquence |
| --- | --- | --- | --- |
| P0-1 | Moteur obsolète et biaisé (`Contempt 24`) | `engine.js:5`, §4.1 | fautes inventées, conseils faux |
| P0-2 | Classification faite sur deux recherches indépendantes | `engine.js:120-128`, §4.3 | précision et pertes faussées, même pour le meilleur coup |
| P0-3 | **Quand le stockage est plein, toutes les analyses sont effacées**, ainsi que le pseudo mémorisé. Le commentaire annonce « les plus anciennes » ; le code supprime toutes les clés `sfa:` | `app.js:170-172` | perte silencieuse de tout l'historique d'analyse |
| P0-4 | Aucun dépôt git | racine | aucune modification n'est réversible, aucun historique |
| P0-5 | Les parties ne sont pas conservées | `app.js:59-60` | pas d'usage hors ligne, retéléchargement complet à chaque visite |

### 5.2 Priorité 1 — limites d'architecture et de performance

| # | Problème | Où | Conséquence |
| --- | --- | --- | --- |
| P1-1 | Stockage dans `localStorage` : 61 Ko mesurés pour une partie de 75 coups, les deux FEN de chaque demi-coup étant stockées | `app.js:160-174` | plafond estimé à environ 80 longues parties (quota habituel de 5 Mo, non testé jusqu'à saturation), puis P0-3 |
| P1-2 | Clé de cache = URL de la partie + profondeur, sans version du moteur ni version du format | `app.js:160` | changer de profondeur fait apparaître la partie comme « non analysée » ; impossible de savoir quel moteur a produit une analyse |
| P1-3 | Chaque frappe dans un filtre relit et décode le cache de chaque ligne affichée (jusqu'à 300 × 61 Ko) ; la synthèse fait de même pour toutes les parties | `app.js:142`, `app.js:221` | ralentissements croissants avec le nombre de parties analysées (déduit du code, non chronométré) |
| P1-4 | `app.js` mélange réseau, état, calcul, rendu HTML et stockage | `app.js` entier | aucune partie n'est testable isolément ; le rendu par concaténation de chaînes ne tiendra pas 11 écrans |
| P1-5 | Un seul Worker, état global (`handlers`, `cancelled`), pas de `worker.onerror`, pas de délai maximal | `engine.js:7-9`, `engine.js:29-33` | si le moteur plante, la promesse ne se termine jamais et l'interface reste bloquée sur « Analyse… » ; aucune parallélisation malgré 16 cœurs |
| P1-6 | Le moteur est téléchargé depuis un CDN à chaque session, sans contrôle d'intégrité | `engine.js:22-29` | dépendance au réseau ; un script tiers non vérifié s'exécute dans l'origine de l'application |
| P1-7 | Pas de routeur : une page, des sections que l'on fait défiler | `index.html` | la navigation à 11 entrées demandée n'a pas de support |

### 5.3 Priorité 1 — rigueur échiquéenne et pédagogique

| # | Problème | Où |
| --- | --- | --- |
| R-1 | La détection du motif d'erreur est une heuristique reconnue comme telle dans le code : « matériel en prise » se déclenche dès que la meilleure réponse adverse capture une pièce d'au moins un cavalier, sans distinguer un simple échange | `engine.js:130-142` |
| R-2 | Les explications affirment des causes psychologiques qu'aucune donnée ne permet de vérifier (« Tu suis ton propre plan sans regarder… », « ton cerveau reconnaît un motif connu… »). C'est contraire à l'exigence « pas d'explication non vérifiée présentée comme certaine » | `metrics.js:27-48`, `metrics.js:138-151` |
| R-3 | Conseils globaux sans taille d'échantillon minimale ni niveau de confiance : « 33 % de tes défaites sont au temps » s'est affiché pour 2 défaites sur 6 ; « tu scores beaucoup moins avec les noirs » pour 17 parties par couleur | `metrics.js:211`, `metrics.js:228` |
| R-4 | Cinq classes de coups au lieu des sept demandées ; « meilleur » exige l'égalité stricte avec le premier choix du moteur, donc un coup équivalent est seulement « correct » | `metrics.js:62-68`, `engine.js:125` |
| R-5 | Précision calculée sur la perte moyenne de la partie ; Lichess, dont la formule est reprise, calcule une précision par coup puis combine. Les seuils (5 / 10 / 20) sont deux fois plus sévères que ceux de Lichess (10 / 20 / 30), sans que ce choix soit documenté | `metrics.js:71-72`, `metrics.js:62-68` |
| R-6 | Phases grossières : ouverture = 16 premiers demi-coups, finale = 12 pièces ou moins, rois et pions compris | `metrics.js:74-78` |
| R-7 | Scores bornés à ±10 pions : un mat et une position à +10 sont indistinguables, la distance au mat est perdue | `metrics.js:51-55` |

### 5.4 Priorité 2 — sécurité, accessibilité, finitions

| # | Problème | Où |
| --- | --- | --- |
| S-1 | La cadence venue de l'API est injectée dans le HTML sans échappement (risque faible, la valeur vient de chess.com) | `app.js:420-421` |
| S-2 | Le lien « voir sur chess.com » reprend l'URL de l'API sans vérifier son schéma | `app.js:314` |
| S-3 | Aucune politique de sécurité de contenu (CSP) | `index.html` |
| A-1 | Lignes de tableau et coups cliquables mais inatteignables au clavier ; boutons de navigation sans libellé accessible ; barre d'évaluation sans rôle ARIA | `index.html`, `app.js` |
| A-2 | Thème sombre uniquement ; pièces en caractères Unicode, dont le rendu dépend de la police du système | `style.css` |
| F-1 | Pas de favicon (erreur 404 à chaque chargement) ; l'application exige un serveur local lancé à la main | `index.html:142` |
| L-1 | Le thème reprend explicitement la palette, les couleurs d'échiquier et les couleurs de classification de chess.com (`style.css:1`), et le titre est « Analyseur de parties chess.com ». À revoir au regard de l'exigence « pas de copie de ressources propriétaires » | `style.css:1-23`, `index.html:6` |

### 5.5 Code dupliqué

Le volume est faible : `pct` existe en deux versions (`app.js:8`, `metrics.js:208`) ; la formule de score `victoires + nulles / 2` est écrite huit fois ; la sérialisation du cache est écrite deux fois (`app.js:168`, `app.js:172`) ; les tableaux HTML sont construits à la main à cinq endroits.

### 5.6 Tests manquants

Seul `metrics.js` est testé (fonctions pures, bonne base). Rien ne couvre `engine.js` (protocole UCI, annulation), `app.js` (agrégation, filtres, cache), l'API chess.com, le stockage, ni l'interface. Pas d'outil de test, pas de lint, pas d'intégration continue.

## 6. Ce qu'il faut garder

- `metrics.js` et `test.mjs` : fonctions pures déjà testées, à faire évoluer plutôt qu'à réécrire.
- Le principe « une seule évaluation par position » de `engine.js`, qui divise le calcul par deux.
- La convention de signe, vérifiée sans défaut.
- Le format des conseils « constat / pourquoi / comment corriger », à condition de fonder le « pourquoi » sur des faits.
- Le choix 100 % navigateur, sans serveur ni compte.
- Le script de test de bout en bout écrit pour cet audit (sans dépendance), à intégrer au dépôt en Phase 1.
