// Sauvegarde complète de la base dans un fichier JSON, et restauration.
import { isPly, isSummary } from '../domain/analysis/metrics';
import type { Analysis, AnalysisKey, Game, Ply } from '../domain/types';
import { SCHEMA_VERSION, getAnalysis, getSetting, putAnalysis, putGames, setSetting, type Db } from './db';

const FORMAT = 'coach-echecs';

export interface Backup {
  format: typeof FORMAT;
  schema: number;
  exportedAt: string;
  games: Game[];
  analyses: Analysis[];
  plies: (AnalysisKey & { plies: Ply[] })[];
  settings: Record<string, unknown>;
}

export async function exportBackup(db: Db): Promise<Backup> {
  const settings: Record<string, unknown> = {};
  for (let c = await db.transaction('settings').store.openCursor(); c; c = await c.continue()) settings[c.key] = c.value;
  return {
    format: FORMAT, schema: SCHEMA_VERSION, exportedAt: new Date().toISOString(),
    games: await db.getAll('games'), analyses: await db.getAll('analyses'), plies: await db.getAll('plies'), settings,
  };
}

const isKey = (k: AnalysisKey) => k && typeof k.gameId === 'string' && typeof k.engine === 'string' && typeof k.depth === 'number';
const str = (x: unknown) => typeof x === 'string';
// tout ce que les écrans lisent sans précaution : une partie incomplète ferait planter la liste
const isGame = (g: Game) => g && [g.id, g.pgn, g.player, g.opening, g.timeClass, g.reason].every(str) &&
  'wb'.includes(g.color) && 'wld'.includes(g.outcome) && str(g.white?.name) && str(g.black?.name) && typeof g.endTime === 'number';
const id = (k: AnalysisKey) => k.gameId + '\n' + k.engine + '\n' + k.depth;

/** Restauration non destructive : ce qui existe déjà dans la base n'est jamais écrasé. */
export async function importBackup(db: Db, data: unknown) {
  const b = data as Partial<Backup> | null;
  if (!b || b.format !== FORMAT || !Array.isArray(b.games) || !Array.isArray(b.analyses) || !Array.isArray(b.plies))
    throw new Error('ce fichier n\'est pas une sauvegarde de l\'application');
  if ((b.schema ?? 0) > SCHEMA_VERSION)
    throw new Error('sauvegarde créée par une version plus récente de l\'application (schéma ' + b.schema + ')');
  if (!b.games.every(isGame) || !b.analyses.every(a => isKey(a) && 'wb'.includes(a.color) && isSummary(a.summary)) ||
      !b.plies.every(p => isKey(p) && Array.isArray(p.plies) && p.plies.every(isPly)))
    throw new Error('sauvegarde endommagée : des enregistrements sont incomplets');

  const g = await putGames(db, b.games, false);
  const plies = new Map(b.plies.map(p => [id(p), p.plies]));
  let added = 0, existing = 0;
  for (const a of b.analyses) {
    if (await getAnalysis(db, a)) existing++;
    else { await putAnalysis(db, a, plies.get(id(a)) ?? []); added++; }
  }
  for (const [key, value] of Object.entries(b.settings ?? {}))
    if ((await getSetting(db, key)) === undefined) await setSetting(db, key, value);
  return { games: { added: g.added, existing: g.duplicates }, analyses: { added, existing } };
}
