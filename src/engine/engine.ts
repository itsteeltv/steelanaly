// Côté navigateur : Stockfish 19 lite servi par l'application (public/engine/), un Worker par
// moteur, un groupe partagé par toute l'application. La logique est dans uci.ts et analyze.ts.
import { EnginePool, type Transport } from './uci';

export { AbortError } from './uci';
export { analyzeGame, PROFILES, type Profile, type ProfileName } from './analyze';

/** Identifiant du moteur dans la base (clé des analyses). */
export const ENGINE_ID = 'sf19-lite';

const ENGINE_URL = import.meta.env.BASE_URL + 'engine/stockfish-19-lite-single.js';

function workerTransport(): Transport {
  const w = new Worker(ENGINE_URL);
  return {
    post: cmd => w.postMessage(cmd),
    onLine: cb => { w.onmessage = e => cb(typeof e.data === 'string' ? e.data : ''); },
    onError: cb => { w.onerror = e => { e.preventDefault(); cb(new Error('le moteur a planté : ' + (e.message || 'erreur inconnue'))); }; },
    terminate: () => w.terminate(),
  };
}

/** Moitié des cœurs, entre 1 et 4 : chaque moteur occupe un cœur et quelques dizaines de Mo. */
const POOL_SIZE = Math.max(1, Math.min(4, Math.floor((navigator.hardwareConcurrency || 2) / 2)));

let pool: EnginePool | null = null;

/** Le groupe de moteurs, démarré au premier appel. Un échec de démarrage permet de réessayer. */
export async function getPool(): Promise<EnginePool> {
  if (!pool) pool = new EnginePool(workerTransport, POOL_SIZE);
  try {
    await pool.ready();
  } catch (e) {
    pool.terminate();
    pool = null;
    throw new Error('le moteur n\'a pas pu démarrer (' + (e instanceof Error ? e.message : String(e)) + ')');
  }
  return pool;
}
