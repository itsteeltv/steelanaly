import { copyFileSync, existsSync, statSync } from 'node:fs';
import { defineConfig } from 'vitest/config';
import type { Plugin } from 'vite';
import preact from '@preact/preset-vite';

// Moteur complet du profil Expert (99 Mo) : trop gros pour le dépôt git, il est copié depuis le
// paquet npm installé vers public/engine/ (non versionné) à chaque lancement, s'il manque ou diffère.
// Servi par l'application elle-même : aucun service extérieur, et le navigateur ne le charge que si
// le profil Expert est choisi.
const FULL_ENGINE = ['stockfish-19-single.js', 'stockfish-19-single.wasm'];
const fullEngine = (): Plugin => ({
  name: 'moteur-complet',
  buildStart() {
    for (const f of FULL_ENGINE) {
      const from = 'node_modules/stockfish/bin/' + f, to = 'public/engine/' + f;
      if (!existsSync(from)) { this.warn('moteur complet absent du paquet stockfish : profil Expert indisponible'); return; }
      if (!existsSync(to) || statSync(to).size !== statSync(from).size) copyFileSync(from, to);
    }
  },
});

// Les données du navigateur (parties, analyses) sont liées à l'adresse exacte, port compris.
// Port fixe et strict : si le port est pris, mieux vaut une erreur qu'une application qui
// démarre ailleurs et semble avoir perdu toutes ses données. `npm run dev -- --port N` pour en changer.
const server = { port: 5173, strictPort: true };

// Le calibrage (plusieurs minutes de moteur) ne tourne qu'à la demande : `npm run calibrate`.
const calibrate = process.argv.some(a => a.includes('calibration'));

export default defineConfig({
  plugins: [preact(), fullEngine()],
  server,
  preview: server,
  test: { include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts', 'tests/engine/**/*.test.ts', ...(calibrate ? ['tests/calibration/**/*.test.ts'] : [])] },
});
