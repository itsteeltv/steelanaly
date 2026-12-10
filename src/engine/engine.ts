// Côté navigateur : Stockfish 19 servi par l'application (public/engine/), un Worker par moteur,
// un groupe par moteur partagé par toute l'application. La logique est dans uci.ts et analyze.ts.
// Moteur lite (1,8 Mo, versionné) pour les profils courants ; moteur complet (99 Mo, copié depuis
// le paquet npm au lancement, non versionné) pour le profil Expert, chargé seulement s'il est choisi.
import { EnginePool, type Transport } from './uci';

export { AbortError } from './uci';
export { analyzeGame, engineOf, PROFILES, type EngineKind, type Profile, type ProfileName } from './analyze';
import type { EngineKind } from './analyze';

/** Identifiant de chaque moteur dans la base (clé des analyses et du cache) et fichier servi. */
export const ENGINES: Record<EngineKind, { id: string; file: string; max: number }> = {
  lite: { id: 'sf19-lite', file: 'stockfish-19-lite-single.js', max: 4 },
  // Chaque instance du moteur complet occupe de l'ordre de 150 Mo de mémoire : deux au plus.
  full: { id: 'sf19-full', file: 'stockfish-19-single.js', max: 2 },
};

/** Moteur lite : identifiant historique, conservé pour les analyses déjà enregistrées. */
export const ENGINE_ID = ENGINES.lite.id;

function workerTransport(kind: EngineKind): Transport {
  const w = new Worker(import.meta.env.BASE_URL + 'engine/' + ENGINES[kind].file);
  return {
    post: cmd => w.postMessage(cmd),
    onLine: cb => { w.onmessage = e => cb(typeof e.data === 'string' ? e.data : ''); },
    onError: cb => { w.onerror = e => { e.preventDefault(); cb(new Error('le moteur a planté : ' + (e.message || 'erreur inconnue'))); }; },
    terminate: () => w.terminate(),
  };
}

/** Moitié des cœurs, entre 1 et le plafond du moteur : chaque moteur occupe un cœur. */
const poolSize = (kind: EngineKind) => Math.max(1, Math.min(ENGINES[kind].max, Math.floor((navigator.hardwareConcurrency || 2) / 2)));

const pools: Partial<Record<EngineKind, EnginePool>> = {};

/** Le groupe de moteurs d'un type, démarré au premier appel. Un échec de démarrage permet de réessayer. */
export async function getPool(kind: EngineKind = 'lite'): Promise<EnginePool> {
  const pool = pools[kind] ??= new EnginePool(() => workerTransport(kind), poolSize(kind));
  try {
    await pool.ready();
  } catch (e) {
    pool.terminate();
    delete pools[kind];
    throw new Error((kind === 'full' ? 'le moteur complet' : 'le moteur') + ' n\'a pas pu démarrer (' + (e instanceof Error ? e.message : String(e)) + ')');
  }
  return pool;
}
