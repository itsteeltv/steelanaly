# FIGMA_ANALYSIS — état au 8 décembre 2026

## Statut : clos — décision du 8 décembre 2026 : interface sans Figma

Tu as retenu l'option C du §6 : l'interface sera conçue directement dans le code, à partir d'un système de design documenté (couleurs, typographie, espacements, composants), en Phase 2. La règle « Figma est la référence » du cahier des charges ne s'applique donc plus, par ta décision. Le fichier Figma d'origine n'a été ni modifié ni supprimé.

En Phase 2, le système de design et un premier écran te seront soumis avant d'être généralisés. Le reste de ce document est conservé comme trace du constat initial.

## Constat initial : la maquette n'a pas pu être consultée

Je n'ai vu aucun écran de la maquette. Rien dans ce document ne décrit ton design : il consigne ce qui a été vérifié, ce qui manque, et la méthode prête pour le jour où le bon fichier sera accessible.

## 1. Ce qui a été vérifié

| Point | Résultat |
| --- | --- |
| MCP Figma | connecté à ton compte (équipe « SteeLTv_ », offre Starter, siège complet, rôle administrateur) |
| Lister tes fichiers | impossible : le MCP n'offre aucun outil pour parcourir un compte, il faut une URL de fichier |
| Lien dans le projet | aucun (ni dans le code, ni sur le Bureau) |
| Fichier fourni | `figma.com/design/TaUxBSL4L8bQvBsVrYd0vg/Untitled` |
| Contenu de ce fichier | **vide** : une seule page « Page 1 », aucun calque (canvas 0 × 0), capture d'écran de 1 × 1 pixel |
| Bibliothèque de ton équipe | vide : aucun composant, aucune variable, aucun style |
| Autres bibliothèques liées au fichier | uniquement les kits par défaut de Figma (Material 3, Simple Design System, kits Apple) |

Le fichier s'appelle « Untitled » et n'a qu'une page vierge : c'est très probablement un nouveau fichier créé par erreur, et la vraie maquette se trouve ailleurs (autre fichier, brouillons, autre compte).

Tu as choisi de poursuivre la Phase 0 sans Figma. Le blocage porte donc sur la Phase 2, pas sur les fondations.

## 2. Ce qu'il me faut

L'URL du fichier qui contient réellement les écrans : dans Figma, ouvre la maquette, puis Partager → Copier le lien. L'idéal est un lien qui pointe sur une frame (il contient `node-id=`). Le fichier doit appartenir au compte connecté ou lui être partagé en lecture.

Si la maquette a été faite ailleurs que dans Figma, des exports d'images permettent une analyse visuelle, mais sans les dimensions, styles et variantes exacts que donne le MCP.

## 3. Méthode prévue dès que le fichier est accessible

1. Lister les pages et les frames de premier niveau, pour dresser la carte des écrans.
2. Pour chaque écran : contexte de design complet et capture, dimensions, grilles, espacements.
3. Relever les variables et les styles : couleurs, typographies, rayons, ombres.
4. Inventorier les composants, leurs variantes et leurs états (survol, actif, désactivé, chargement, vide, erreur).
5. Relever les interactions et transitions du prototype.
6. Confronter les écrans à la navigation à 11 entrées et aux 8 modules, pour lister les écrans manquants.
7. Mettre ce document à jour avec la cartographie, les jetons de design et la liste des écarts.

Je n'apporterai aucune modification au fichier Figma d'origine.

## 4. Référence provisoire : l'interface actuelle

En attendant, la seule référence visuelle vérifiable est l'application existante. Ce tableau décrit l'existant, pas la maquette.

| Élément | Valeur actuelle (`style.css`) |
| --- | --- |
| Fonds | `#302e2b` (page), `#262522` (panneaux), `#3c3b39` (contrôles) |
| Texte | `#f4f4f4`, secondaire `#a8a6a3` |
| Accent | `#81b64c`, survol `#a3d160`, arête `#5d8a35` |
| Échiquier | cases `#ebecd0` et `#739552`, surbrillance du coup joué en jaune |
| Classifications | meilleur `#81b64c`, correct `#95b776`, imprécision `#f7c631`, erreur `#ffa459`, gaffe `#fa412d` |
| Typographie | Segoe UI / police système, 15 px, titres en graisse 800 |
| Rayon, largeur | 6 px ; contenu limité à 1 180 px |
| Composants | carte chiffre + libellé, tableau à en-tête collant, bloc conseil numéroté, pastille de classification, barre d'évaluation horizontale, échiquier en grille CSS avec pièces Unicode |
| Écrans | un seul, en quatre sections empilées : rapport global, analyse moteur, liste des parties, partie détaillée |
| Points de rupture | 840 px et 520 px ; pas de débordement horizontal constaté à 390 px |
| Thèmes | sombre uniquement |

Attention : cette palette est reprise de chess.com, comme l'indique le commentaire en tête de `style.css`. Elle ne peut pas servir de base à l'identité du produit final (voir AUDIT, L-1).

## 5. Écart entre l'existant et la navigation visée

| Entrée de navigation | Existe aujourd'hui |
| --- | --- |
| Accueil | non |
| Analyser | partiel : une section de la page |
| Historique | partiel : une section de la page |
| Bilan | partiel : bas de la vue d'une partie |
| Statistiques | partiel : « Rapport global », sans graphique |
| Problèmes | non |
| Leçons | non |
| Robots | non |
| Entraîneur | non |
| Progression | non |
| Paramètres | non |

Dix écrans sur onze sont donc à concevoir ou à refondre. Savoir lesquels existent déjà dans ta maquette est la première question à trancher quand le fichier sera lisible.

## 6. Trois façons de lever le blocage

| Option | Description | Remarque |
| --- | --- | --- |
| A | Tu fournis le lien du bon fichier | recommandé : c'est ce que ton cahier des charges prévoit |
| B | Je crée la maquette dans un **nouveau** fichier Figma (système de design, puis écrans), que tu valides avant tout développement d'interface | possible avec le MCP, sans toucher à aucun fichier existant |
| C | Je développe l'interface à partir d'un système de design écrit dans le code, sans passer par Figma | le plus rapide, mais contraire à ta règle « Figma est la référence » : à ne retenir que si tu le décides |

Dans tous les cas, les Phases 1 et 3 (fondations, moteur) ne dépendent pas de la maquette et peuvent avancer.
