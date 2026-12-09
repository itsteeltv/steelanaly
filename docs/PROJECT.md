# PROJECT — cahier des charges et mode d'emploi

État au 8 décembre 2026 (fin de Phase 1). Ce document résume le cahier des charges que tu as fourni ; il ne le remplace pas.

## But

Transformer l'analyseur de parties chess.com en un coach d'échecs complet, qui fonctionne entièrement dans le navigateur, sans compte ni serveur.

Huit modules : statistiques avancées, explications des coups, bilan interactif, jouer avec l'entraîneur, robots, leçons, problèmes, cours avec répétition espacée. Une fonction transversale : un profil pédagogique qui relie les modules (les erreurs trouvées dans les parties alimentent les exercices et les recommandations).

L'état réel de chaque module est dans `FEATURES.md`, l'ordre de réalisation dans `ROADMAP.md`.

## Règles non négociables

- Aucune fonction factice, aucun bouton sans action, aucune page inachevée présentée comme finie.
- Aucune statistique inventée, aucun résultat d'analyse simulé.
- Aucune explication d'échecs non vérifiée présentée comme certaine.
- Aucune suppression injustifiée de fonction existante, aucune perte de donnée existante.
- Pas de dépendance ni de doublon inutile.
- Aucune ressource propriétaire de chess.com copiée.
- Aucune fonction validée sans test.
- La documentation de `docs/` est tenue à jour à chaque phase.
- Une phase ne commence qu'après ta validation de la précédente.

Confirmation demandée avant : supprimer des données, toute opération destructive, remplacer une architecture sans migration sûre, modifier des paramètres système, utiliser un service payant ou engager des frais, publier des données ou déployer publiquement, modifier ou supprimer le fichier Figma d'origine.

## Décisions prises

| # | Décision | Date |
| --- | --- | --- |
| D1 | Vite + TypeScript + Preact + Vitest | 2026-12-08 |
| D2 | Stockfish 19 lite, à intégrer en Phase 3 | 2026-12-08 |
| D3 | Adresse d'origine non communiquée : la reprise des anciennes analyses ne dépend d'aucune adresse (outil d'export autonome + import de fichier) | 2026-12-08 |
| D4 | Interface conçue sans Figma, à partir d'un système de design documenté dans le code (Phase 2) | 2026-12-08 |
| D5 | Dépôt git local, premier commit de l'état initial (`527f38c`) | 2026-12-08 |
| D6 | Identité visuelle : à définir en Phase 2 | en attente |

## Lancer l'application

Il faut Node.js 22.12 ou plus récent, en version paire (22, 24, 26 : exigence de l'outil de test). Développé et vérifié avec Node 26.1.

```
npm install        une seule fois
npm run dev        puis ouvrir http://localhost:5173
```

L'ancienne façon de l'ouvrir (un serveur de fichiers pointé sur le dossier) ne fonctionne plus : le code est maintenant compilé par Vite.

`npm run build` produit la version optimisée dans `dist/`, et `npm run preview` la sert à la même adresse que `npm run dev`.

**Garde toujours la même adresse.** Les parties et les analyses sont rangées par le navigateur sous l'adresse exacte (port compris). Le port est fixé à 5173 ; s'il est occupé, le lancement échoue au lieu de démarrer ailleurs. Pour en changer volontairement : `npm run dev -- --port 8000`. Avant un changement d'adresse ou de navigateur, télécharge une sauvegarde (écran Paramètres) et restaure-la de l'autre côté.

## Reprendre les analyses de l'ancienne version

Elles sont dans le navigateur, liées à l'adresse où tu ouvrais l'ancienne application. Rien n'y est modifié ni supprimé.

- Si tu lances la nouvelle application à cette même adresse (`npm run dev -- --port <ton ancien port>`), l'écran Paramètres les détecte : bouton « Reprendre ces analyses ».
- Sinon : sers le dossier du projet comme avant, ouvre `/public/export-analyses.html`, télécharge le fichier, puis, dans la nouvelle application, Paramètres → « Reprendre depuis un fichier d'export ».

Une analyse reprise s'affiche dès que la partie correspondante est chargée (synchronisation chess.com de la période concernée).

## Documents

| Fichier | Contenu |
| --- | --- |
| `ROADMAP.md` | phases, statut, journal |
| `FEATURES.md` | état réel de chaque fonction |
| `ARCHITECTURE.md` | pile technique, organisation du code, moteur |
| `DATABASE.md` | schéma de la base locale, migrations, sauvegarde |
| `TESTING.md` | tests et façon de les lancer |
| `KNOWN_ISSUES.md` | défauts connus et limites |
| `CALIBRATION.md` | classification des coups : sources, jeu de référence, mesures, décisions |
| `CHANGELOG.md` | changements par phase |
| `AUDIT.md` | audit initial (Phase 0), conservé tel quel |
| `FIGMA_ANALYSIS.md` | constat sur la maquette et décision prise |
