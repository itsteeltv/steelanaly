import { defineConfig } from 'vitest/config';
import preact from '@preact/preset-vite';

// Les données du navigateur (parties, analyses) sont liées à l'adresse exacte, port compris.
// Port fixe et strict : si le port est pris, mieux vaut une erreur qu'une application qui
// démarre ailleurs et semble avoir perdu toutes ses données. `npm run dev -- --port N` pour en changer.
const server = { port: 5173, strictPort: true };

export default defineConfig({
  plugins: [preact()],
  server,
  preview: server,
  test: { include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'] },
});
