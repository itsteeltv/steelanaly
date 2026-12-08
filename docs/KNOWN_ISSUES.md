# KNOWN_ISSUES — défauts connus et limites

État au 8 décembre 2026 (fin de Phase 1). Les références `P0-1`, `R-3`… renvoient à `AUDIT.md` §8.

## Fiabilité de l'analyse — à corriger en Phase 3

La Phase 1 n'a pas touché au moteur ni à la classification : ce qui suit est inchangé depuis l'audit, et l'application le signale à l'écran Parties.

| # | Défaut | Effet visible |
| --- | --- | --- |
| P0-1 | Moteur de 2019, évaluations biaisées en faveur du camp au trait (`Contempt 24`) | fautes signalées à tort, surtout dans l'ouverture ; précision sous-estimée |
| P0-2 | L'évaluation avant et après un coup vient de deux recherches indépendantes | un coup classé « meilleur » peut afficher une forte perte. Vu au dernier test : « 73. d6 ★ +1,46 → +0,09 » parmi les coups les plus coûteux |
| R-1 | Détection du motif d'erreur par une heuristique grossière | « matériel en prise » peut désigner un simple échange |
| R-2 | Les textes « Pourquoi » affirment des causes psychologiques non vérifiables | conseils à prendre comme des pistes, pas comme un diagnostic |
| R-3 | Conseils globaux sans taille d'échantillon minimale | une tendance peut être annoncée sur trois parties |
| R-4 à R-7 | Cinq classes de coups au lieu de sept, précision calculée sur la moyenne de la partie, phases grossières, scores bornés à ±10 | voir l'audit |
| P1-5 | Un seul Worker, pas de délai maximal ni de reprise sur erreur | si le moteur plante, l'analyse reste bloquée : recharger la page (rien n'est perdu, les analyses terminées sont enregistrées une à une) |
| P1-6 | Le moteur est téléchargé depuis un CDN à chaque session | **l'analyse demande une connexion**. La consultation des parties et des analyses déjà faites fonctionne hors ligne |

Conséquence : les analyses faites aujourd'hui, comme celles reprises de l'ancienne version, seront à refaire après la Phase 3. Elles restent conservées.

## Limites de la Phase 1

| Limite | Détail | Prévu |
| --- | --- | --- |
| Lancement | l'application se lance avec `npm run dev` ; l'ouvrir avec un simple serveur de fichiers affiche une page vide | Phase 10 (version installable) |
| Données liées à l'adresse | changer de port, de navigateur ou vider les données du site fait repartir d'une base vide. Parade : sauvegarde puis restauration (Paramètres) | rappel à l'écran dès maintenant |
| Un seul joueur actif | charger un autre pseudo change le joueur affiché ; les parties du précédent restent en base mais aucun écran ne permet d'y revenir sans recharger son pseudo | Phase 2 |
| Analyses reprises sans partie | une ancienne analyse n'apparaît que lorsque sa partie est chargée (synchroniser la période concernée). Elle est comptée dans Paramètres | — |
| Cadence d'un PGN importé | déduite de l'en-tête `TimeControl` ; « inconnue » s'il est absent | — |
| Import PGN sans limite de taille | un très gros fichier est lu entièrement en mémoire et validé partie par partie, ce qui peut figer l'onglet quelques secondes | Phase 10 |
| Stockage plein | l'écriture échoue avec le message du navigateur, sans rien effacer ; pas encore de message dédié ni d'indicateur d'espace | Phase 10 |
| Apparence | l'interface d'origine est conservée, y compris sa palette proche de celle de chess.com (L-1) et son thème sombre unique (A-2) | Phase 2 |
| Accessibilité | les coups de la liste et les « coups les plus coûteux » se cliquent mais ne reçoivent pas le focus clavier (les flèches gauche et droite parcourent la partie) ; pièces en caractères Unicode | Phase 2 |
| Sécurité | pas de politique de sécurité de contenu (S-3) | Phase 10, avec le moteur embarqué |
| Navigateurs | vérifié automatiquement sur Chrome uniquement | Phase 10 |

## Corrigé en Phase 1

P0-3 (effacement de toutes les analyses quand le stockage est plein), P0-4 (pas de dépôt git), P0-5 (parties non conservées), P1-1 (stockage `localStorage` avec les FEN), P1-2 (clé sans identifiant de moteur), P1-3 (relecture du cache à chaque frappe), P1-4 (`app.js` monolithique), P1-7 (pas de routeur), S-1 et S-2 (échappement et schéma du lien externe), A-1 en partie (libellés des boutons, rôle de la barre d'évaluation, lien « voir » atteignable au clavier), période comptée en mois calendaires, nom d'ouverture tronqué, liste coupée à 300 lignes sans le dire.
