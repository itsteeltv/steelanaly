# KNOWN_ISSUES — défauts connus et limites

État au 10 décembre 2026 (Phase 3, étape 3e). Les références `P0-1`, `R-3`… renvoient à `AUDIT.md` §8.

## Fiabilité de l'analyse — à corriger en Phase 3

Le moteur a été remplacé à l'étape 3a. Reste :

| # | Défaut | Effet visible | Prévu |
| --- | --- | --- | --- |
| Reproductibilité | chaque profil plafonne le temps par recherche : la profondeur atteinte dépend de la machine et de sa charge (elle est affichée), et deux analyses de la même partie peuvent différer sur des coups limites. Mesuré : voir `CALIBRATION.md` | un coup proche d'une frontière peut changer de classe d'une analyse à l'autre | — (contrepartie d'une durée d'analyse maîtrisée) |
| Profil standard | il n'atteint en moyenne qu'environ 14 des 16 demi-coups visés avec 4 moteurs | légèrement moins fiable que son nom ne le laisse croire ; la profondeur est affichée | à revoir si besoin |
| Classes sans faute | « meilleur » couvre tout coup à moins de 2 points du premier choix du moteur ; excellent, bon coup et correct se partagent la bande de 2 à 5 points, où le moteur lui-même hésite | ces trois classes renseignent peu ; seules les fautes alimentent statistiques et conseils | décision du 9 décembre 2026 |
| Taille du cache | le cache de positions n'est jamais purgé : quelques centaines d'octets par demi-coup, soit quelques Mo pour des milliers de parties | aucun aujourd'hui | Phase 10 (purge et indicateur d'espace) |
| Bascule de la partie | définie comme le coup joué depuis la dernière position où le perdant avait au moins 40 % de chances de gain : un seuil choisi, pas une vérité ; une partie perdue au temps ou par abandon dans une position tenable est dite « décidée hors de l'échiquier » | — | — |
| Fautes positionnelles | une faute sans mat, sans perte de matériel dans la variante et sans motif reconnu ne reçoit qu'une explication indicative (« le moteur préfère… »). Proportion mesurée : `tests/calibration/explain-report.md` | pas de raison donnée pour ces fautes | à reprendre si besoin (structure de pions, sécurité du roi, activité) |
| Motifs couverts | fourchette, clouage, enfilade, attaque et échec à la découverte, pièce sans défense, mat du couloir. Pas encore : surcharge, déviation, attraction, coup intermédiaire, pièce piégée, double échec | une tactique de ces familles n'est expliquée que par le matériel ou le mat qu'elle produit | — |
| Motifs « probables » | détection sur l'échiquier sans calcul : les défenseurs comptés sont ceux qui attaquent la case (le roi compris, même s'il ne pourrait pas reprendre sans danger), sans rayons X | un motif signalé peut ne pas être la raison principale de l'écart ; d'où le niveau « probable » | — |
| Notation | les coups des explications sont en notation anglaise (K, Q, R, B, N), comme la liste des coups | — | 2 (notation française partout) |
| Synthèses antérieures à la 3d | une analyse Stockfish 19 faite avant l'étape 3d garde dans son bilan les motifs de l'ancienne heuristique, jusqu'à sa mise à jour (bouton dans la vue de la partie, ou analyse par lot ; les calculs déjà faits sont relus). Les explications coup par coup, elles, sont déjà celles des nouveaux détecteurs | compteurs de motifs approximatifs sur ces parties | — |
| R-3 | conseils globaux sans taille d'échantillon minimale | une tendance peut être annoncée sur trois parties | 9 |
| R-6 | phases grossières | voir l'audit | 4 |
| Précision mélangée | la précision des analyses de l'ancien moteur garde l'ancienne formule ; la synthèse de plusieurs parties peut mêler les deux tant qu'elles ne sont pas ré-analysées | écart de quelques points | bouton « Mettre à jour les analyses pas à jour » (écran Parties, étape 3e) |
| Profil Expert | moteur complet, 99 Mo : premier chargement de quelques secondes, de l'ordre de 150 Mo de mémoire par moteur (deux au plus), plusieurs minutes par partie. Il est copié depuis `node_modules` au lancement (`vite.config.ts`) : sans `npm install`, il manque et le profil échoue avec un message | — | — |
| Anciennes analyses | celles de l'ancien moteur restent affichées, avec un avertissement, tant que la partie n'est pas ré-analysée ; graphique et résumé n'existent que pour les analyses Stockfish 19 (il faut les variantes) | ré-analyse par lot disponible depuis l'étape 3e | — |

Les analyses de l'ancien moteur (reprises ou faites en Phase 1) sont conservées et restent lisibles.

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
| Sécurité | pas de politique de sécurité de contenu (S-3) | Phase 10 |
| Navigateurs | vérifié automatiquement sur Chrome uniquement | Phase 10 |

## Corrigé en Phase 3

Étape 3a : P0-1, P0-2, P1-5, P1-6, R-7, R-4 en partie. Étape 3b : reprise d'une analyse interrompue, cache de positions. Étape 3c : R-4 (seuils calibrés et figés), R-5 (précision calculée comme Lichess). Étape 3d : R-1 (motifs établis par les variantes du moteur et des détecteurs testés), R-2 (textes « Pourquoi » remplacés par des constats mesurés) (voir `CHANGELOG.md`).

Correction de l'audit : R-5 affirmait que les seuils de Lichess étaient de 10 / 20 / 30 points, deux fois moins sévères que ceux de l'application. C'est faux : Lichess compte 0,1 / 0,2 / 0,3 sur une échelle de -1 à 1, soit 5 / 10 / 15 points de probabilité de gain (source lue le 9 décembre 2026, voir `CALIBRATION.md`). `AUDIT.md` est conservé tel quel.

## Corrigé en Phase 1

P0-3 (effacement de toutes les analyses quand le stockage est plein), P0-4 (pas de dépôt git), P0-5 (parties non conservées), P1-1 (stockage `localStorage` avec les FEN), P1-2 (clé sans identifiant de moteur), P1-3 (relecture du cache à chaque frappe), P1-4 (`app.js` monolithique), P1-7 (pas de routeur), S-1 et S-2 (échappement et schéma du lien externe), A-1 en partie (libellés des boutons, rôle de la barre d'évaluation, lien « voir » atteignable au clavier), période comptée en mois calendaires, nom d'ouverture tronqué, liste coupée à 300 lignes sans le dire.
