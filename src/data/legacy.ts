// Reprise des analyses de l'ancienne application, stockées dans localStorage sous
// `sfa:<url de la partie>:<profondeur>`. Lecture seule : les clés d'origine ne sont jamais
// modifiées ni supprimées ici.
import { isPly, isSummary, summarize } from '../domain/analysis/metrics';
import type { Analysis, Ply } from '../domain/types';
import { gameId } from '../services/chesscom';
import { getAnalysis, getPlies, getSetting, putAnalysis, setSetting, type Db } from './db';

/** Moteur de l'ancienne application : « Stockfish 2019-08-15 Multi-Variant », Contempt 24. */
export const LEGACY_ENGINE = 'sf10-mv-asm';

export interface LegacyItem { analysis: Analysis; plies: Ply[] }
export interface LegacyError { key: string; reason: string }

export function readLegacy(storage: Storage): Record<string, string> {
  const out: Record<string, string> = {};
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i)!;
    if (k.startsWith('sfa:')) out[k] = storage.getItem(k)!;
  }
  return out;
}

export function convertLegacy(entries: Record<string, string>): { items: LegacyItem[]; user: string | null; errors: LegacyError[] } {
  const items: LegacyItem[] = [], errors: LegacyError[] = [];
  let user: string | null = null;
  for (const [key, raw] of Object.entries(entries)) {
    if (key === 'sfa:user') { user = raw; continue; }
    try {
      const m = /^sfa:(.+):(\d+)$/.exec(key);
      if (!m) throw new Error('clé non reconnue');
      const v = JSON.parse(raw);
      if (!v || !Array.isArray(v.plies) || !v.plies.length || (v.color !== 'w' && v.color !== 'b'))
        throw new Error('contenu incomplet');
      if (!v.plies.every(isPly)) throw new Error('coup inexploitable');
      // les FEN se recalculent à partir du PGN : inutile de les stocker (4/5 du volume d'origine)
      const plies: Ply[] = v.plies.map(({ fenBefore: _b, fenAfter: _a, ...p }: Ply & { fenBefore?: string; fenAfter?: string }) => p);
      // un résumé incomplet (version plus ancienne) se recalcule à partir des coups : on ne perd pas l'analyse
      const summary = isSummary(v.summary) ? v.summary : summarize(plies, v.color);
      items.push({ analysis: { gameId: gameId(m[1]), engine: LEGACY_ENGINE, depth: +m[2], color: v.color, summary, createdAt: 0, legacy: true }, plies });
    } catch (e) {
      errors.push({ key, reason: (e as Error).message });
    }
  }
  return { items, user, errors };
}

/** Écrit les anciennes analyses dans la base, puis relit chacune pour vérifier qu'elle est intacte. */
export async function migrateLegacy(db: Db, entries: Record<string, string>) {
  const { items, user, errors } = convertLegacy(entries);
  for (const it of items) await putAnalysis(db, it.analysis, it.plies);

  let migrated = 0;
  for (const it of items) {
    const stored = await getAnalysis(db, it.analysis);
    const plies = await getPlies(db, it.analysis);
    if (stored && plies && stored.summary.accuracy === it.analysis.summary.accuracy &&
        plies.length === it.plies.length && plies.every((p, i) => p.san === it.plies[i].san && p.tag === it.plies[i].tag)) migrated++;
  }
  if (user && (await getSetting(db, 'player')) === undefined) await setSetting(db, 'player', user);
  return { found: items.length + errors.length, migrated, errors, verified: migrated === items.length, user };
}
