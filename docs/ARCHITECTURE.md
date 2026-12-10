# ARCHITECTURE — recommandation

État au 8 décembre 2026, fin de Phase 1. La pile technique (§2), l'organisation du code (§3) et la base locale (§5, détail dans `DATABASE.md`) sont en place. Le moteur (§4) reste une proposition, à réaliser en Phase 3. Les décisions **D1** à **D6** sont récapitulées à la fin.

## 1. Principes

1. **Application locale, 100 % navigateur.** Pas de serveur applicatif, pas de compte. Un seul utilisateur, un usage quotidien, des données qui restent sur ta machine.
2. **La logique d'échecs ne connaît ni l'écran ni le réseau.** Tout ce qui calcule (classification, statistiques, motifs, répétition espacée, choix de coup d'un robot) est fait de fonctions pures, testées sans navigateur. C'est déjà le cas de `metrics.js`, qui sert de modèle.
3. **Une seule source de vérité : la base locale.** Les écrans lisent la base ; ils ne retéléchargent ni ne recalculent ce qui est déjà stocké.
4. **Le moteur ne bloque jamais l'interface** et toute analyse est annulable et reprenable.
5. **Une évaluation n'existe pas sans son contexte** : position, camp au trait, point de vue, profondeur atteinte, variante, moteur et version.
6. **Pas de dépendance sans raison écrite.** Chaque paquet ajouté est justifié ci-dessous.

## 2. Pile technique (D1)

| Besoin | Choix recommandé | Pourquoi | Alternative écartée |
| --- | --- | --- | --- |
| Langage | TypeScript | le modèle de données passe de 2 structures à une quinzaine ; les types évitent les erreurs de signe et d'unité (centipions, probabilité de gain, point de vue) | JavaScript annoté : possible, mais contrôles plus faibles |
| Outil de build | Vite | serveur de développement, découpage du code, envoi des en-têtes nécessaires au moteur multi-thread | aucun build (état actuel) : ne permet ni TypeScript ni composants |
| Interface | Preact | composants réutilisables pour 11 écrans, 4 Ko, même écriture que React donc le code de référence fourni par Figma s'adapte directement | concaténation de chaînes HTML (état actuel) : 470 lignes pour 4 sections, non testable, risque d'injection ; React : plus lourd sans bénéfice ici |
| Règles du jeu | chess.js (paquet npm au lieu de la copie dans `vendor/`) | déjà utilisé, licence BSD-2 | — |
| Moteur | paquet `stockfish` 19, fichiers servis par l'application | voir §4 | CDN à chaque session (état actuel) |
| Base locale | IndexedDB, avec la petite bibliothèque `idb` | seule base du navigateur adaptée à des milliers de parties ; `idb` (≈ 1 Ko) évite d'écrire à la main la gestion des transactions | `localStorage` (état actuel) : 5 Mo ; SQLite en WASM : 1 Mo de plus et un stockage OPFS, sans besoin de requêtes SQL à ce stade |
| Tests unitaires | Vitest | même configuration que Vite, exécute aussi les tests actuels | — |
| Tests d'interface | le script DevTools écrit pendant l'audit | fonctionne déjà, aucune dépendance | Playwright : à adopter seulement si le script devient insuffisant |
| Échiquier | composant maison, évolution de l'existant | l'affichage actuel fonctionne ; il faut ajouter le déplacement des pièces, les flèches et des pièces en SVG. Contrôle total pour coller à la maquette | Chessground : excellent, mais licence GPL-3 et style propre |
| Graphiques | SVG écrit à la main (courbe, barres) | les besoins sont simples | bibliothèque de graphiques : à réévaluer en Phase 4 si les besoins dépassent courbes et barres |

Sans build, l'application actuelle s'ouvre avec un simple serveur de fichiers. Avec Vite, il faudra `npm install` une fois, puis `npm run dev` ; une version construite reste un dossier de fichiers statiques.

## 3. Organisation du code

```
src/
  domain/       logique pure, sans écran ni réseau
    analysis/   classification, précision, phases, motifs, explications
    stats/      agrégations, tendances, niveaux de confiance
    training/   problèmes (classement, sélection), répétition espacée, moteur de leçon
    bots/       personnalités, choix du coup
    pedagogy/   profil du joueur, recommandations
  engine/       Worker UCI, groupe de Workers, file d'attente, cache de positions
  data/         base IndexedDB, migrations, import, export, sauvegarde
  services/     API chess.com, lecture de PGN, noms d'ouvertures
  ui/           composants, écrans, routeur, thème
  content/      leçons et robots (fichiers de données)
public/
  engine/       fichiers du moteur
  data/         problèmes et ouvertures embarqués
tests/          unit/, integration/, e2e/
docs/
```

En place à la fin de la Phase 1 : `domain/analysis`, `domain/stats`, `engine` (un Worker, moteur d'origine), `data`, `services` (chess.com, PGN), `ui` (cinq écrans, routeur par ancre d'adresse), `public/export-analyses.html`, `tests/`. Les autres dossiers seront créés avec le code qui les remplit.

Règle de dépendance : `ui` → `domain`, `engine`, `data`, `services`. `domain` ne dépend de rien d'autre que chess.js. Les écrans ne parlent jamais directement au Worker ni à IndexedDB.

## 4. Moteur d'échecs

### 4.1 Choix (D2)

| Profil | Moteur | Limite par position | Usage |
| --- | --- | --- | --- |
| Rapide | Stockfish 19 lite | profondeur 12, plafonnée à 100 ms | parcourir un lot de parties |
| Standard | Stockfish 19 lite | profondeur 16, plafonnée à 300 ms | analyse par défaut |
| Approfondi | Stockfish 19 lite | profondeur 20, plafonnée à 2 s | partie importante, création d'exercices |
| Expert | Stockfish 19 complet (94 Mo, téléchargé à la demande) | profondeur 24 ou plus, plafonnée en temps | position critique |
| Personnalisé | au choix | profondeur et temps libres | |

Les valeurs sont des points de départ à calibrer en Phase 3. La profondeur est un objectif et le temps un plafond : l'application enregistre et affiche la profondeur réellement atteinte, sans jamais en promettre une.

Le moteur lite mono-thread (1,8 Mo) fonctionne sur n'importe quel hébergement statique. Les variantes multi-thread exigent deux en-têtes HTTP d'isolation que le serveur de développement peut envoyer ; elles restent une option, car lancer plusieurs moteurs mono-thread en parallèle donne déjà l'essentiel du gain sur une machine à 16 cœurs.

**Réalisé (étape 3a)** : profils rapide, standard, approfondi et personnalisé, avec les valeurs ci-dessus (`src/engine/analyze.ts`).

**Réalisé (étape 3e)** : profil Expert, profondeur 24 plafonnée à 5 s par recherche, sur le moteur complet (`stockfish-19-single`, 99 Mo). Ta décision du 10 décembre 2026 : servi par l'application elle-même et appliqué à toute la partie. Le fichier n'est pas versionné (trop gros) : `vite.config.ts` le copie depuis le paquet npm vers `public/engine/` au lancement et à la construction. Le navigateur ne le charge que si le profil est choisi. Deux moteurs au plus (mémoire). Identifiant `sf19-full`, distinct du lite pour les analyses et le cache ; une analyse Expert dispense des profils du moteur lite de profondeur inférieure.

### 4.2 Service d'analyse

**Réalisé (étape 3a)** : groupe de Workers, file à priorités, annulation, délais, redémarrage (`src/engine/uci.ts`, sans dépendance au navigateur, testé sous Node avec le vrai moteur ; `src/engine/engine.ts` crée les Workers). Cache de positions et reprise sans recalcul : faits en 3b (`positions` dans la base, voir `DATABASE.md`). Comparaison dans la même position : recherche normale, puis, si le moteur préfère un autre coup, recherche restreinte au coup joué (`searchmoves`), mêmes limites.

- **Groupe de Workers** : plusieurs moteurs lite en parallèle (nombre réglable, par défaut la moitié des cœurs, plafonné), chacun traitant une position à la fois.
- **File d'attente à priorités** : position affichée à l'écran, puis partie ouverte, puis lot en arrière-plan.
- **Annulation** par tâche ; **reprise** : chaque position évaluée est écrite aussitôt, une analyse interrompue repart d'où elle s'est arrêtée.
- **Cache de positions** partagé entre parties (les ouvertures se répètent), indexé par position et moteur ; on garde l'évaluation la plus profonde.
- **Robustesse** : erreur et délai maximal sur chaque requête, redémarrage du Worker en cas de plantage.

### 4.3 Règles d'évaluation

- Toute évaluation est stockée **du point de vue des blancs**, avec le camp au trait à côté. La conversion vers « le joueur » se fait à l'affichage, à un seul endroit.
- Les mats gardent leur distance (`mat en 3`), au lieu d'être écrasés à ±10 pions comme aujourd'hui.
- **Le coup joué est comparé au meilleur coup dans la même recherche** (plusieurs lignes, ou recherche restreinte au coup joué). Cela supprime le défaut mesuré dans l'audit, où le meilleur coup « perdait » des points.
- Aucune option faussant l'évaluation n'est active (le `Contempt` du moteur actuel disparaît avec lui).
- Chaque analyse porte le nom du moteur, sa version, son réseau, le profil et la profondeur atteinte.

### 4.4 Classification en sept classes (calibrée le 9 décembre 2026)

Mesure : perte de probabilité de gain entre le meilleur coup et le coup joué, en points de pourcentage, les deux issus de la même recherche. Probabilité de gain : formule de Lichess (constante -0,00368208, centipions bornés à ±1000), identique à celle déjà employée.

| Classe | Règle |
| --- | --- |
| Meilleur coup | premier choix du moteur, ou perte inférieure à 2 |
| Excellent coup | de 2 à 3 |
| Bon coup | de 3 à 4 |
| Coup correct | de 4 à 5 |
| Imprécision | de 5 à 10 |
| Erreur | de 10 à 15 |
| Gaffe | 15 ou plus |

Mats : un mat forcé laissé à l'adversaire ou un mat forcé perdu suit les règles de Lichess (gaffe, ramenée à erreur ou imprécision si la position était déjà très mauvaise, ou reste très bonne). Méthode, sources et mesures : `CALIBRATION.md`. Les valeurs sont figées par `tests/unit/metrics.test.ts`.

Précision d'une partie : calcul de Lichess (moyenne de la moyenne pondérée par la volatilité et de la moyenne harmonique des précisions par coup), avec une différence : la perte de chaque coup vient de la comparaison dans la même recherche, et non de deux positions évaluées séparément.

### 4.5 Explications

Une explication est assemblée à partir de faits vérifiables, jamais inventée :

| Source | Faits |
| --- | --- |
| Moteur | variante du meilleur coup, variante qui réfute le coup joué, écart d'évaluation, mat forcé |
| Position (chess.js) | pièces attaquées et défendues, matériel gagné ou perdu au terme de la variante, échecs, pièces clouées |
| Détecteurs de motifs | fourchette, clouage, enfilade, attaque à la découverte, pièce non défendue, mat du couloir… chacun avec ses tests sur des positions connues |

Chaque explication porte un niveau de certitude. **Certain** : mat forcé, ou perte de matériel démontrée par la variante. **Probable** : motif détecté sur la variante. **Indicatif** : simple écart d'évaluation, formulé comme tel (« le moteur préfère … »), sans raison inventée. Les textes sont des gabarits en français, remplis avec les coups et les cases réels.

Réalisation (étape 3d, `src/domain/analysis/explain.ts`, testée par `tests/unit/explain.test.ts`) :

| Élément | Règle |
| --- | --- |
| Mat | score de mat du moteur pour le coup joué ou le meilleur coup : mat permis, mat manqué, mat inévitable, coup qui mate ou force le mat. La variante du mat est citée |
| Matériel | la variante est jouée coup par coup ; le bilan est lu à la dernière position **réglée** : camp au trait pas en échec, aucune reprise possible sur la case de la dernière prise, aucune prise gagnante (pièce non défendue ou prise par moins fort) ni promotion à jouer. Lecture limitée aux dix premiers demi-coups de la variante (au-delà, la suite est trop lointaine pour être dite certaine). Pièce = pion 1, cavalier et fou 3, tour 5, dame 9. Écart d'au moins un point entre la variante du coup joué et celle du meilleur coup. Le texte donne le bilan net : les pièces échangées s'annulent |
| Reprise | si le coup précédent de l'adversaire prenait une pièce, le bilan part de la position d'avant : une reprise n'est pas un gain, ne pas reprendre est une perte |
| Fourchette | la pièce jouée attaque au moins deux pièces adverses, chacune roi, plus forte qu'elle, ou non défendue, dont une vaut au moins un cavalier ; la case d'arrivée est sûre |
| Clouage, enfilade | sur la ligne d'une pièce à longue portée qui vient de jouer : pièce visée devant une plus forte (clouage) ou roi ou pièce plus forte devant une pièce qui sera gagnée (enfilade) ; case d'arrivée sûre |
| Attaque à la découverte | une pièce à longue portée attaque, grâce au coup, une pièce adverse qu'elle n'attaquait pas : roi (échec à la découverte), pièce plus forte ou non défendue |
| Pièce sans défense | prise d'une pièce (cavalier ou plus) non défendue, ou défendue mais prise par une pièce de moindre valeur. Sur une reprise (prise sur la case de la prise précédente), seule la prise par moins fort est retenue ; sur une reprise jouée sans faute, rien |
| Mat du couloir | roi maté sur sa première rangée par une tour ou une dame sur cette rangée, les cases devant lui occupées par ses propres pièces |

Sur une faute, les motifs sont cherchés dans la réfutation (les deux premiers coups adverses de la variante du coup joué) et dans la variante du meilleur coup (« manqué »). Sur un coup sans faute, dans le coup lui-même. « Case sûre » : la pièce n'y est pas attaquée, ou elle y est défendue et aucun attaquant ne vaut moins qu'elle.

L'explication est recalculée à l'affichage à partir des variantes enregistrées avec chaque demi-coup : une analyse faite avant l'étape 3d s'explique sans nouveau calcul. Le motif de chaque faute (`threat` : mat permis, mat manqué, matériel perdu, gain manqué) est aussi enregistré pour les synthèses ; une analyse porte la version des détecteurs qui l'ont rempli (`detectors`), et l'application propose de mettre à jour celles d'une version antérieure (les calculs du moteur sont relus dans le cache).

### 4.6 Bilan d'une partie (étape 3e)

`src/domain/analysis/review.ts`, testé par `tests/unit/review.test.ts`. Calculé à l'affichage à partir des demi-coups enregistrés (analyses Stockfish 19).

| Élément | Règle |
| --- | --- |
| Courbe | chances de gain des blancs à chaque position (formule de Lichess), clic vers la position |
| Bascule | coup joué depuis la dernière position où le perdant avait au moins 40 % de chances de gain. Si cette position est la dernière : partie décidée hors de l'échiquier (temps, abandon). Nulle : le plus grand écart, s'il atteint 10 points |
| Moments décisifs | erreurs et gaffes des deux camps, les cinq plus coûteuses, dans l'ordre de la partie |
| Cinq questions | où la partie a basculé ; ta plus grosse faute (avec son fait le plus sûr) ; l'occasion manquée (mat ou gain de matériel démontré par la variante du meilleur coup) ; la phase la plus coûteuse (au moins trois coups) ; ce qui a marché (meilleurs coups, coup le plus fort démontré). Chaque réponse sans donnée le dit |

## 5. Base de données locale

IndexedDB, une base versionnée. **Le schéma réellement en place (version 1 : `games`, `analyses`, `plies`, `settings`) est décrit dans `DATABASE.md`.** Le tableau ci-dessous est la cible à terme : chaque magasin sera ajouté par migration quand le code qui l'utilise existera.

| Magasin | Clé | Contenu | Index |
| --- | --- | --- | --- |
| `players` | identifiant | profil local, pseudo chess.com, historique des classements | — |
| `games` | identifiant stable | PGN, en-têtes, source (chess.com, PGN, robot, entraîneur), couleur, résultat, cause, ouverture, cadence, classements | joueur + date, ouverture, source, cadence, résultat |
| `analyses` | partie + moteur + profil | évaluations par demi-coup, meilleurs coups, variantes, profondeur atteinte, résumé, état (partielle ou complète) | partie |
| `positions` | position + moteur | évaluation la plus profonde, variante | — |
| `puzzles` | identifiant | position, solution, classement, thèmes, origine (Lichess ou personnelle), partie d'origine | thème, classement, origine |
| `attempts` | automatique | problème, date, réussite, durée, classement avant et après | problème, date |
| `progress` | leçon | état, score, étapes franchies, dates | état |
| `reviews` | carte | position ou variante à réviser, échéance, intervalle, facilité, répétitions, oublis | échéance |
| `pedagogy` | joueur + date | instantané du profil : faiblesses, preuves chiffrées, confiance | joueur |
| `settings` | nom | préférences, profil moteur, thème | — |
| `meta` | nom | version du schéma, journal des migrations | — |

Les leçons et la fiche des robots sont des fichiers de contenu, pas des enregistrements. Les statistiques sont calculées à partir de `games` et `analyses`, et mises en cache seulement si une mesure le justifie.

Identifiant d'une partie : celui de chess.com quand il existe ; pour un PGN importé, une empreinte des joueurs, de la date et des coups. C'est ce qui permet de détecter les doublons.

## 6. Préserver les données existantes (D3)

Tes analyses actuelles sont dans le `localStorage` de ton navigateur, sous les clés `sfa:<url de la partie>:<profondeur>`. Deux contraintes :

- Elles sont liées à **l'adresse exacte** depuis laquelle tu ouvres l'application (par exemple `http://localhost:8000`). Servie depuis un autre port, la nouvelle application ne les verra pas.
- Elles ont été produites par le moteur biaisé (AUDIT §4) : elles restent consultables, mais doivent être signalées comme anciennes et proposées à la ré-analyse.

Procédure (réalisée en Phase 1, voir `DATABASE.md` ; l'export est une page autonome, ton adresse d'origine n'étant pas connue) :

1. **Sauvegarde** : un bouton « Exporter mes analyses » télécharge un fichier JSON de toutes les clés `sfa:`. Aucune autre action tant que ce fichier n'existe pas.
2. **Lecture** des anciennes structures et validation de chaque entrée.
3. **Migration** vers `analyses`, avec la marque « moteur d'origine : Stockfish 2019 multi-variantes ».
4. **Vérification** : même nombre d'entrées, mêmes demi-coups, mêmes résumés.
5. Les clés d'origine **ne sont pas supprimées**. Leur nettoyage sera une action explicite, confirmée par toi.

## 7. Services externes et contenus

| Élément | Source | Licence ou condition |
| --- | --- | --- |
| Parties, profil | API publique de chess.com | données publiques ; requêtes en série pour respecter leurs limites ; l'application reste utilisable sans elle grâce à l'import PGN |
| Moteur | Stockfish 19 | GPL-3 : libre pour ton usage ; obligations à étudier avant toute diffusion publique |
| Problèmes | base de problèmes Lichess | CC0 ; un sous-ensemble équilibré par thème et par classement sera embarqué |
| Noms d'ouvertures | référentiel d'ouvertures de Lichess | CC0 ; remplace le découpage fragile des URL de chess.com et fonctionne pour les PGN importés |
| Pièces | jeu de pièces libre, à choisir selon la maquette | licence à vérifier à l'intégration |
| Leçons | contenu original, écrit pour le projet | — |

Rien ne vient des contenus propriétaires de chess.com.

## 8. Sécurité

- Plus de script chargé depuis un CDN : le moteur est servi par l'application.
- Politique de sécurité de contenu limitant le réseau à l'application et à `api.chess.com`.
- Fin de la construction de HTML par concaténation : les composants échappent le texte par défaut.
- Les PGN importés sont des données non fiables : validation par chess.js, limites de taille, rapport d'erreurs.

## 9. Décisions

D1, D2 et D5 : acceptées le 8 décembre 2026. D3 : adresse non communiquée, contournée par un export indépendant de l'adresse. D4 : interface sans Figma. D6 : en attente (Phase 2).

| # | Décision | État |
| --- | --- | --- |
| D1 | Pile technique | acceptée : Vite + TypeScript + Preact + Vitest, en place |
| D2 | Moteur | acceptée : Stockfish 19 lite par défaut, complet à la demande pour le profil Expert — à réaliser en Phase 3 |
| D3 | Adresse d'origine de tes analyses actuelles | non communiquée : export par page autonome et import de fichier, détection automatique si l'adresse est la même |
| D4 | Maquette | interface sans Figma, système de design documenté dans le code (Phase 2) |
| D5 | Dépôt git local | fait : commit `527f38c` de l'état initial, branche `phase-1` |
| D6 | Identité visuelle | en attente : recommandation inchangée, abandonner la palette reprise de chess.com |
