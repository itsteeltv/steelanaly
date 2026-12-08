# CHANGELOG

## Phase 1 — Architecture et fondations (8 décembre 2026)

Branche `phase-1`. État de départ : commit `527f38c`.

### Ajouté

- Base locale IndexedDB (schéma version 1, migrations) : les parties et les analyses sont conservées et consultables hors ligne.
- Import de fichiers PGN (un ou plusieurs, plusieurs parties par fichier) : validation de chaque partie, détection des doublons, rapport des parties refusées avec la raison.
- Sauvegarde complète téléchargeable et restauration sans écrasement.
- Reprise des analyses de l'ancienne version : détection à la même adresse, ou fichier produit par la page autonome `public/export-analyses.html`. Vérification par relecture ; les données d'origine ne sont pas touchées.
- Navigation par écrans : Accueil, Statistiques, Parties, vue d'une partie, Paramètres. États vides, de chargement et d'erreur sur chaque écran ; page « introuvable ».
- Bouton « Analyser cette partie » dans la vue d'une partie.
- Avertissement visible sur les limites du moteur actuel.
- Tests : 57 unitaires et d'intégration, un parcours de bout en bout de 50 vérifications.

### Modifié

- Pile technique : Vite, TypeScript strict, Preact, Vitest. chess.js vient de npm (plus de copie dans `vendor/`).
- Code découpé en `src/domain`, `src/engine`, `src/data`, `src/services`, `src/ui`.
- La période « N mois » compte des mois calendaires ; les mois terminés déjà téléchargés ne sont pas redemandés.
- La synthèse des parties analysées est calculée à partir des fiches, sans relire tous les coups.
- La liste des parties annonce le nombre réel et propose « afficher plus » au lieu de couper à 300 lignes.
- L'analyse continue quand on change d'écran.
- Le titre devient « Analyseur de parties d'échecs » (les PGN ne viennent plus seulement de chess.com).
- Lancement : `npm run dev`, adresse fixe `http://localhost:5173`.

### Corrigé

- Stockage plein : plus aucun effacement automatique des analyses.
- Nom d'ouverture tronqué quand l'adresse chess.com contient une suite de coups.
- Lien vers la partie d'origine : seules les adresses `https` sont acceptées ; les valeurs venues de l'API sont échappées.

### Inchangé volontairement

- Le moteur, la classification des coups, les textes de conseil et l'apparence : Phases 3 et 2. Voir `KNOWN_ISSUES.md`.

### Supprimé

- `app.js`, `engine.js`, `metrics.js`, `style.css`, `test.mjs`, `vendor/chess.js` à la racine : remplacés par leur équivalent dans `src/` et `tests/`. Les originaux restent dans le commit `527f38c`.

## Phase 0 — Audit (8 décembre 2026)

Audit du code, mesures du moteur, analyse de la maquette (fichier vide). Aucun fichier applicatif modifié. Documents : `AUDIT.md`, `FIGMA_ANALYSIS.md`, `FEATURES.md`, `ARCHITECTURE.md`, `ROADMAP.md`.
