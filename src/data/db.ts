// Base locale (IndexedDB). Seule source de vérité de l'application : les écrans lisent ici.
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type { Analysis, AnalysisKey, CachedPly, Game, Ply } from '../domain/types';

export type { CachedPly };

type Key = [string, string, number];

interface Schema extends DBSchema {
  games: { key: string; value: Game; indexes: { player: string } };
  analyses: { key: Key; value: Analysis; indexes: { gameId: string } };
  plies: { key: Key; value: AnalysisKey & { plies: Ply[] } };
  settings: { key: string; value: unknown };
  /** Cache des évaluations par position et coup joué (étape 3b). Hors sauvegarde : il se recalcule. */
  positions: { key: [string, string, string]; value: CachedPly & { engine: string } };
}

export type Db = IDBPDatabase<Schema>;

// Une étape par version du schéma. Ne jamais modifier une étape déjà publiée : en ajouter une.
const MIGRATIONS: ((db: Db) => void)[] = [
  db => {
    db.createObjectStore('games', { keyPath: 'id' }).createIndex('player', 'player');
    db.createObjectStore('analyses', { keyPath: ['gameId', 'engine', 'depth'] }).createIndex('gameId', 'gameId');
    db.createObjectStore('plies', { keyPath: ['gameId', 'engine', 'depth'] });
    db.createObjectStore('settings');
  },
  db => {
    db.createObjectStore('positions', { keyPath: ['engine', 'fen', 'move'] });
  },
];

export const SCHEMA_VERSION = MIGRATIONS.length;

export const openAppDb = (name = 'coach-echecs'): Promise<Db> =>
  openDB<Schema>(name, SCHEMA_VERSION, {
    upgrade(db, oldVersion) {
      for (let v = oldVersion; v < SCHEMA_VERSION; v++) MIGRATIONS[v](db);
    },
  });

const keyOf = (k: AnalysisKey): Key => [k.gameId, k.engine, k.depth];

/* ---------------------------------------------------------------- parties ---- */

/** `overwrite` : remplacer une partie déjà présente (resynchronisation) ou la conserver (import). */
export async function putGames(db: Db, games: Game[], overwrite: boolean): Promise<{ added: number; duplicates: number }> {
  const tx = db.transaction('games', 'readwrite');
  let added = 0, duplicates = 0;
  for (const g of games) {
    const exists = (await tx.store.getKey(g.id)) !== undefined;
    if (exists) duplicates++; else added++;
    if (!exists || overwrite) await tx.store.put(g);
  }
  await tx.done;
  return { added, duplicates };
}

export const getGame = (db: Db, id: string): Promise<Game | undefined> => db.get('games', id);

/** Parties d'un joueur, les plus récentes d'abord. */
export const getGames = async (db: Db, player: string): Promise<Game[]> =>
  (await db.getAllFromIndex('games', 'player', player)).sort((a, b) => b.endTime - a.endTime);

/* --------------------------------------------------------------- analyses ---- */

export async function putAnalysis(db: Db, analysis: Analysis, plies: Ply[]): Promise<void> {
  const tx = db.transaction(['analyses', 'plies'], 'readwrite');
  await tx.objectStore('analyses').put(analysis);
  await tx.objectStore('plies').put({ gameId: analysis.gameId, engine: analysis.engine, depth: analysis.depth, plies });
  await tx.done;
}

/** Fiches de toutes les analyses, sans les coups. */
export const getAnalyses = (db: Db): Promise<Analysis[]> => db.getAll('analyses');

export const getAnalysesFor = (db: Db, gameId: string): Promise<Analysis[]> => db.getAllFromIndex('analyses', 'gameId', gameId);

export const getAnalysis = (db: Db, key: AnalysisKey): Promise<Analysis | undefined> => db.get('analyses', keyOf(key));

export const getPlies = async (db: Db, key: AnalysisKey): Promise<Ply[] | null> =>
  (await db.get('plies', keyOf(key)))?.plies ?? null;

/* ----------------------------------------------------- cache de positions ---- */

/** `engine` distingue moteur et réseau : un autre moteur ne relit pas ces évaluations. */
export async function getPosition(db: Db, engine: string, fen: string, move: string): Promise<CachedPly | undefined> {
  const v = await db.get('positions', [engine, fen, move]);
  if (!v) return undefined;
  const { engine: _, ...entry } = v;
  return entry;
}

export const putPosition = async (db: Db, engine: string, entry: CachedPly): Promise<void> => {
  await db.put('positions', { ...entry, engine });
};

/* --------------------------------------------------------------- réglages ---- */

export const getSetting = <T = unknown>(db: Db, key: string): Promise<T | undefined> =>
  db.get('settings', key) as Promise<T | undefined>;

export const setSetting = async (db: Db, key: string, value: unknown): Promise<void> => {
  await db.put('settings', value, key);
};

export const countAll = async (db: Db): Promise<{ games: number; analyses: number }> =>
  ({ games: await db.count('games'), analyses: await db.count('analyses') });
