// État partagé de l'interface : base ouverte, message d'état, analyse en cours, route.
import { useEffect, useState } from 'preact/hooks';
import { getAnalyses, getGames, getPosition, getSetting, openAppDb, putAnalysis, putPosition, type Db } from '../data/db';
import { AbortError, ENGINES, PROFILES, analyzeGame, engineOf, getPool, type Profile, type ProfileName } from '../engine/engine';
import { DETECTORS_VERSION } from '../domain/analysis/explain';
import { isAnalyzed } from '../domain/stats/aggregate';
import type { Analysis, CachedPly, Game } from '../domain/types';

export const dbReady = openAppDb();

/** Petit magasin observable : une valeur, des abonnés, un hook. */
export function createStore<T>(value: T) {
  const subs = new Set<(v: T) => void>();
  return {
    get: () => value,
    set(v: T) { value = v; subs.forEach(f => f(v)); },
    use(): T {
      const [s, set] = useState(value);
      useEffect(() => {
        const f = (v: T) => set(() => v);
        subs.add(f);
        f(value);
        return () => { subs.delete(f); };
      }, []);
      return s;
    },
  };
}

export const status = createStore({ msg: '', err: false });
export const say = (msg: string, err = false) => status.set({ msg, err });
export const fail = (e: unknown) => say(e instanceof Error ? e.message : String(e), true);

/** Incrémenté après chaque écriture en base : les écrans abonnés relisent leurs données. */
const dataVersion = createStore(0);
export const bump = () => dataVersion.set(dataVersion.get() + 1);

/** Lit des données dans la base, et les relit à chaque écriture. `undefined` pendant le chargement. */
export function useData<T>(load: (db: Db) => Promise<T>, deps: unknown[] = []): T | undefined {
  const v = dataVersion.use();
  const [state, set] = useState<T>();
  useEffect(() => {
    let live = true;
    dbReady.then(load).then(x => { if (live) set(() => x); }, fail);
    return () => { live = false; };
  }, [v, ...deps]);
  return state;
}

export interface Library { player: string | null; games: Game[]; analyses: Analysis[] }

/** Joueur actif, ses parties (les plus récentes d'abord) et toutes les fiches d'analyse. */
export const useLibrary = () => useData<Library>(async db => {
  const player = (await getSetting<string>(db, 'player')) ?? null;
  return { player, games: player ? await getGames(db, player) : [], analyses: await getAnalyses(db) };
});

export function useRoute(): string {
  const read = () => decodeURIComponent(location.hash.slice(1)) || '/';
  const [route, set] = useState(read);
  useEffect(() => {
    const f = () => set(read());
    addEventListener('hashchange', f);
    return () => removeEventListener('hashchange', f);
  }, []);
  return route;
}

/* ------------------------------------------------------- analyse moteur ---- */

/** Profil d'analyse choisi ; `personnalise` utilise `depth` et `movetime` tels quels. */
export const profile = createStore<{ name: ProfileName } & Profile>({ name: 'standard', ...PROFILES.standard });
export const batch = createStore({ running: false, done: 0, total: 1 });

/**
 * Vrai si la partie est déjà analysée au moins à cette profondeur, avec les détecteurs actuels, par
 * le moteur du profil ou par un plus fort (une analyse Expert dispense des profils du moteur lite).
 */
export const upToDate = (g: Game, analyses: Analysis[], p: Profile & { name: ProfileName }) =>
  (engineOf(p.name) === 'lite' ? [ENGINES.lite.id, ENGINES.full.id] : [ENGINES.full.id])
    .some(e => isAnalyzed(analyses, g.id, e, p.depth, DETECTORS_VERSION));

let controller: AbortController | null = null;

/** Analyse des parties l'une après l'autre. Vit hors des écrans : naviguer ne l'interrompt pas. */
export async function runBatch(games: Game[], priority = 2): Promise<void> {
  if (batch.get().running) return;
  const p = profile.get();
  const db = await dbReady;
  const known = await getAnalyses(db);
  const todo = games.filter(g => !upToDate(g, known, p));
  if (!todo.length) return say('Ces parties sont déjà analysées avec ce profil.');

  batch.set({ running: true, done: 0, total: 1 });
  controller = new AbortController();
  const { signal } = controller;
  try {
    say('Démarrage du moteur…');
    const kind = engineOf(p.name), engineId = ENGINES[kind].id;
    if (kind === 'full') say('Chargement du moteur complet (99 Mo, la première fois seulement)…');
    const pool = await getPool(kind);
    // Cache propre au moteur et à son réseau : chaque demi-coup calculé y est écrit aussitôt.
    const engineKey = engineId + '/' + pool.network;
    const cache = { get: (fen: string, move: string) => getPosition(db, engineKey, fen, move), put: (e: CachedPly) => putPosition(db, engineKey, e) };
    let reused = 0;
    for (const [i, g] of todo.entries()) {
      const opp = g.color === 'w' ? g.black.name : g.white.name;
      say('Analyse ' + (i + 1) + '/' + todo.length + ' — ' + opp + ' (profil ' + label(p) + ')');
      const res = await analyzeGame(pool, g.pgn, g.color, p, { signal, priority, cache, onProgress: (done, total) => batch.set({ running: true, done, total }) });
      reused += res.fromCache;
      await putAnalysis(db, {
        gameId: g.id, engine: engineId, depth: p.depth, color: g.color, summary: res.summary, createdAt: Date.now(),
        engineName: pool.name, network: pool.network, profile: p.name, movetime: p.movetime, depthMin: res.depthMin, depthAvg: res.depthAvg, detectors: DETECTORS_VERSION,
      }, res.plies);
      bump();
    }
    say('Analyse terminée.' + (reused ? ' ' + reused + ' demi-coups repris de calculs déjà faits.' : ''));
  } catch (e) {
    if (e instanceof AbortError) say('Analyse interrompue.'); else fail(e);
  } finally {
    controller = null;
    batch.set({ running: false, done: 0, total: 1 });
  }
}

export const stopBatch = () => controller?.abort();

export const label = (p: { name: ProfileName; depth: number; movetime: number }) =>
  p.name === 'personnalise' ? 'personnalisé, profondeur ' + p.depth + ', ' + p.movetime + ' ms' : PROFILES[p.name].label.toLowerCase();
