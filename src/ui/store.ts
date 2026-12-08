// État partagé de l'interface : base ouverte, message d'état, analyse en cours, route.
import { useEffect, useState } from 'preact/hooks';
import { getAnalyses, getGames, getSetting, openAppDb, putAnalysis, type Db } from '../data/db';
import { ENGINE_ID, analyzeGame, cancelAnalysis, initEngine } from '../engine/engine';
import { isAnalyzed } from '../domain/stats/aggregate';
import type { Analysis, Game } from '../domain/types';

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

export const depth = createStore(11);
export const batch = createStore({ running: false, done: 0, total: 1 });

/** Vrai si le moteur courant a déjà analysé cette partie au moins à cette profondeur. */
export const upToDate = (g: Game, analyses: Analysis[], d: number) => isAnalyzed(analyses, g.id, ENGINE_ID, d);

/** Analyse des parties l'une après l'autre. Vit hors des écrans : naviguer ne l'interrompt pas. */
export async function runBatch(games: Game[]): Promise<void> {
  if (batch.get().running) return;
  const d = depth.get();
  const db = await dbReady;
  const known = await getAnalyses(db);
  const todo = games.filter(g => !upToDate(g, known, d));
  if (!todo.length) return say('Ces parties sont déjà analysées à cette profondeur.');

  batch.set({ running: true, done: 0, total: 1 });
  let stopped = false;
  try {
    await initEngine(say);
    for (const [i, g] of todo.entries()) {
      const opp = g.color === 'w' ? g.black.name : g.white.name;
      say('Analyse ' + (i + 1) + '/' + todo.length + ' — ' + opp + ' (profondeur ' + d + ')');
      const res = await analyzeGame(g.pgn, g.color, d, (done, total) => batch.set({ running: true, done, total }));
      if (!res) { stopped = true; break; }
      await putAnalysis(db, { gameId: g.id, engine: ENGINE_ID, depth: d, color: g.color, summary: res.summary, createdAt: Date.now() }, res.plies);
      bump();
    }
    say(stopped ? 'Analyse interrompue.' : 'Analyse terminée.');
  } catch (e) {
    fail(e);
  } finally {
    batch.set({ running: false, done: 0, total: 1 });
  }
}

export const stopBatch = cancelAnalysis;
